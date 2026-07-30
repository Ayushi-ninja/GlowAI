-- Users extended profile
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  full_name text,
  avatar_url text,
  is_pro boolean default false,
  pro_expires_at timestamptz,
  razorpay_subscription_id text,
  scanner_scans_today integer default 0,
  scanner_last_reset date default current_date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Skin profiles from quiz
create table if not exists public.skin_profiles (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  skin_type text not null,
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

-- AI generated routines
create table if not exists public.routines (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  skin_profile_id uuid references public.skin_profiles(id),
  am_routine jsonb not null default '[]',
  pm_routine jsonb not null default '[]',
  weekly_treatments jsonb default '[]',
  ingredient_warnings jsonb default '[]',
  pro_tips text[] default '{}',
  skin_summary text,
  estimated_cost_primary integer,
  estimated_cost_budget integer,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- Community posts
create table if not exists public.posts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  content text not null,
  image_url text,
  tagged_products jsonb default '[]',
  tagged_concerns text[] default '{}',
  likes_count integer default 0,
  comments_count integer default 0,
  is_influencer_post boolean default false,
  created_at timestamptz default now()
);

-- Post likes
create table if not exists public.post_likes (
  user_id uuid references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, post_id)
);

-- Post comments
create table if not exists public.comments (
  id uuid default gen_random_uuid() primary key,
  post_id uuid references public.posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz default now()
);

-- Influencer profiles
create table if not exists public.influencers (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade unique,
  handle text unique not null,
  bio text,
  follower_count integer default 0,
  verified boolean default false,
  storefront_slug text unique,
  requires_disclosure boolean default true,
  created_at timestamptz default now()
);

-- Skin progress photos
create table if not exists public.skin_photos (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  photo_url text not null,
  week_number integer not null,
  user_notes text,
  analysis_result jsonb,
  created_at timestamptz default now()
);

-- Subscriptions
create table if not exists public.subscriptions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  plan text not null default 'free',
  status text not null default 'active',
  razorpay_subscription_id text,
  razorpay_payment_id text,
  amount_inr integer,
  started_at timestamptz default now(),
  ends_at timestamptz,
  created_at timestamptz default now()
);

-- Scanner usage tracking
create table if not exists public.scanner_usage (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  ip_address text,
  scanned_at timestamptz default now(),
  products_scanned jsonb default '[]'
);

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.skin_profiles enable row level security;
alter table public.routines enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.influencers enable row level security;
alter table public.skin_photos enable row level security;
alter table public.subscriptions enable row level security;
alter table public.scanner_usage enable row level security;

-- RLS Policies
create policy "Users can read own profile"
  on public.profiles for select using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

create policy "Users can read own skin profiles"
  on public.skin_profiles for all using (auth.uid() = user_id);

create policy "Users can read own routines"
  on public.routines for all using (auth.uid() = user_id);

create policy "Posts are public to read"
  on public.posts for select using (true);

create policy "Users can create own posts"
  on public.posts for insert with check (auth.uid() = user_id);

create policy "Users can manage own likes"
  on public.post_likes for all using (auth.uid() = user_id);

create policy "Comments are public to read"
  on public.comments for select using (true);

create policy "Users can create comments"
  on public.comments for insert with check (auth.uid() = user_id);

create policy "Influencers are public"
  on public.influencers for select using (true);

create policy "Users can read own photos"
  on public.skin_photos for all using (auth.uid() = user_id);

create policy "Users can read own subscriptions"
  on public.subscriptions for select using (auth.uid() = user_id);
