-- Ensure public.profiles exists (app + migrations 006–009 expect it).
-- Safe if you previously only ran 001_glowai_core.sql (which creates public.users).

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

-- Add columns that older installs may be missing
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
create policy "Users can read own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Backfill from public.users when that legacy table exists
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'users'
  ) then
    insert into public.profiles (id, full_name, avatar_url, email, is_pro, created_at)
    select
      u.id,
      u.name,
      u.avatar_url,
      u.email,
      coalesce(u.is_pro, false),
      coalesce(u.created_at, now())
    from public.users u
    on conflict (id) do update set
      full_name = coalesce(excluded.full_name, public.profiles.full_name),
      avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
      email = coalesce(excluded.email, public.profiles.email),
      is_pro = excluded.is_pro;
  end if;
end $$;

-- Keep profiles in sync when a new auth user signs up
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
