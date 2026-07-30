-- GlowAI core schema: auth-linked profiles, routines, scanner limits, influencer disclosure
-- Run in Supabase SQL editor or via supabase db push after linking project.

-- App user profile (1:1 with auth.users)
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  email text,
  phone text,
  avatar_url text,
  is_pro boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.users enable row level security;

create policy "Users can read own row"
  on public.users for select
  using (auth.uid() = id);

create policy "Users can update own row"
  on public.users for update
  using (auth.uid() = id);

create policy "Users can insert own row"
  on public.users for insert
  with check (auth.uid() = id);

create table if not exists public.skin_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  skin_type text,
  concerns text[] default '{}',
  skin_tone text,
  age int,
  climate text,
  budget text,
  allergies text[] default '{}',
  updated_at timestamptz not null default now(),
  unique (user_id)
);

create index if not exists skin_profiles_user_id_idx on public.skin_profiles (user_id);

alter table public.skin_profiles enable row level security;

create policy "Owner can manage skin profile"
  on public.skin_profiles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  skin_summary text,
  am_steps jsonb not null default '[]'::jsonb,
  pm_steps jsonb not null default '[]'::jsonb,
  weekly_treatments jsonb not null default '[]'::jsonb,
  ingredient_warnings jsonb,
  pro_tips text[] default '{}',
  generated_at timestamptz not null default now()
);

create index if not exists routines_user_id_idx on public.routines (user_id);

alter table public.routines enable row level security;

create policy "Owner can manage routines"
  on public.routines for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Scanner daily usage (IP fingerprint for anonymous; user_id for logged-in)
create table if not exists public.scanner_daily_usage (
  id uuid primary key default gen_random_uuid(),
  usage_date date not null,
  subject_type text not null check (subject_type in ('ip', 'user')),
  subject_key text not null,
  scans int not null default 0,
  updated_at timestamptz not null default now(),
  unique (usage_date, subject_type, subject_key)
);

create index if not exists scanner_daily_usage_lookup_idx
  on public.scanner_daily_usage (usage_date, subject_type, subject_key);

alter table public.scanner_daily_usage enable row level security;

-- No client access: only service role used from API routes
create policy "No direct client access to scanner_daily_usage"
  on public.scanner_daily_usage for all
  using (false);

-- Influencer storefront + ASCI disclosure default
create table if not exists public.influencers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  handle text not null,
  follower_count int default 0,
  verified boolean not null default false,
  storefront_slug text unique,
  bio text,
  requires_disclosure boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists influencers_user_id_idx on public.influencers (user_id);

alter table public.influencers enable row level security;

create policy "Public read verified influencers"
  on public.influencers for select
  using (verified = true);

-- Auto-create public.users row on signup (requires service role trigger or handle in app)
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do update
    set email = excluded.email,
        name = coalesce(excluded.name, public.users.name),
        avatar_url = coalesce(excluded.avatar_url, public.users.avatar_url);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Atomic scanner allowance + increment (called from Next.js with service role)
create or replace function public.try_scanner_scan(
  p_usage_date date,
  p_subject_type text,
  p_subject_key text,
  p_limit int
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_scans int;
begin
  select scans into v_scans
  from public.scanner_daily_usage
  where usage_date = p_usage_date
    and subject_type = p_subject_type
    and subject_key = p_subject_key
  for update;

  if not FOUND then
    insert into public.scanner_daily_usage (usage_date, subject_type, subject_key, scans)
    values (p_usage_date, p_subject_type, p_subject_key, 1);
    return jsonb_build_object('allowed', true, 'scans', 1, 'limit', p_limit);
  end if;

  if v_scans >= p_limit then
    return jsonb_build_object('allowed', false, 'scans', v_scans, 'limit', p_limit);
  end if;

  update public.scanner_daily_usage
  set scans = scans + 1,
      updated_at = now()
  where usage_date = p_usage_date
    and subject_type = p_subject_type
    and subject_key = p_subject_key
  returning scans into v_scans;

  return jsonb_build_object('allowed', true, 'scans', v_scans, 'limit', p_limit);
end;
$$;

revoke all on function public.try_scanner_scan(date, text, text, int) from public;
grant execute on function public.try_scanner_scan(date, text, text, int) to service_role;
