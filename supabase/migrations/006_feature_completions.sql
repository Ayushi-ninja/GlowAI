-- Community saves, newsletter, consultation booking requests
-- Safe on partial installs: creates profiles + posts if missing.

create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  full_name text,
  avatar_url text,
  email text,
  is_pro boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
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

alter table public.posts
  add column if not exists saves_count integer not null default 0;

alter table public.posts
  add column if not exists media_url text;

create table if not exists public.post_saves (
  user_id uuid references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, post_id)
);

create index if not exists post_saves_post_id_idx on public.post_saves (post_id);
create index if not exists post_saves_user_id_idx on public.post_saves (user_id);

alter table public.post_saves enable row level security;

drop policy if exists "own saves" on public.post_saves;
create policy "own saves" on public.post_saves
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.newsletter_subscribers (
  id uuid default gen_random_uuid() primary key,
  email text not null unique,
  source text default 'blog',
  created_at timestamptz default now()
);

alter table public.newsletter_subscribers enable row level security;

drop policy if exists "anyone can subscribe" on public.newsletter_subscribers;
create policy "anyone can subscribe" on public.newsletter_subscribers
  for insert with check (true);

-- Allow reading subscriber count / existence only via service role (no public select)

create table if not exists public.consultation_requests (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  dermatologist_id text not null,
  dermatologist_name text,
  preferred_slot text,
  concern text,
  notes text,
  status text not null default 'pending',
  created_at timestamptz default now()
);

create index if not exists consultation_requests_user_id_idx
  on public.consultation_requests (user_id);

alter table public.consultation_requests enable row level security;

drop policy if exists "own consultation requests" on public.consultation_requests;
create policy "own consultation requests" on public.consultation_requests
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
