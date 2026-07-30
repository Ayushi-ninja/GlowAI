-- ============================================================
-- GlowAI repair: paste into Supabase SQL Editor and Run once
-- Fixes: relation "public.profiles" does not exist
-- Also creates posts/routines/community tables if missing.
-- Then re-run 006, 007, 008, 009 as needed.
-- ============================================================

create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  full_name text,
  avatar_url text,
  email text,
  is_pro boolean default false,
  pro_expires_at timestamptz,
  razorpay_subscription_id text,
  scanner_scans_today integer default 0,
  scanner_last_reset date default current_date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists is_pro boolean default false;
alter table public.profiles add column if not exists pro_expires_at timestamptz;
alter table public.profiles add column if not exists razorpay_subscription_id text;
alter table public.profiles add column if not exists scanner_scans_today integer default 0;
alter table public.profiles add column if not exists scanner_last_reset date default current_date;
alter table public.profiles add column if not exists created_at timestamptz default now();
alter table public.profiles add column if not exists updated_at timestamptz default now();

alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'users'
  ) then
    insert into public.profiles (id, full_name, avatar_url, email, is_pro, created_at)
    select u.id, u.name, u.avatar_url, u.email, coalesce(u.is_pro, false), coalesce(u.created_at, now())
    from public.users u
    on conflict (id) do update set
      full_name = coalesce(excluded.full_name, public.profiles.full_name),
      avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
      email = coalesce(excluded.email, public.profiles.email),
      is_pro = excluded.is_pro;
  end if;
end $$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table if not exists public.skin_profiles (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  skin_type text not null default 'combination',
  concerns text[] default '{}',
  skin_tone text,
  age integer,
  climate text,
  budget text,
  current_products text[] default '{}',
  allergies text[] default '{}',
  routine_time text,
  new_to_skincare boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.routines (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  skin_profile_id uuid references public.skin_profiles(id),
  am_routine jsonb not null default '[]',
  pm_routine jsonb not null default '[]',
  am_steps jsonb default '[]',
  pm_steps jsonb default '[]',
  weekly_treatments jsonb default '[]',
  ingredient_warnings jsonb default '[]',
  pro_tips text[] default '{}',
  skin_summary text,
  estimated_cost_primary integer,
  estimated_cost_budget integer,
  is_active boolean default true,
  generated_at timestamptz default now(),
  created_at timestamptz default now()
);

create table if not exists public.posts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  content text not null,
  image_url text,
  media_url text,
  tagged_products jsonb default '[]',
  tagged_concerns text[] default '{}',
  likes_count integer default 0,
  comments_count integer default 0,
  saves_count integer not null default 0,
  is_influencer_post boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.post_likes (
  user_id uuid references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, post_id)
);

create table if not exists public.comments (
  id uuid default gen_random_uuid() primary key,
  post_id uuid references public.posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz default now()
);

create table if not exists public.influencers (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade unique,
  handle text unique not null,
  bio text,
  follower_count integer default 0,
  verified boolean default false,
  storefront_slug text unique,
  platform text,
  commission_rate numeric(5,2) default 15,
  requires_disclosure boolean default true,
  created_at timestamptz default now()
);

create table if not exists public.skin_photos (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  photo_url text not null,
  thumbnail_url text,
  week_number integer not null default 1,
  user_notes text,
  analysis_result jsonb,
  is_public boolean default false,
  captured_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

select 'profiles_ok' as status, count(*)::int as profile_rows from public.profiles;
