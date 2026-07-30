-- Additional tables for GlowAI Phase 1-2 features
-- Products, Posts, Skin Photos, Subscriptions

-- Enable pgvector extension (required for vector similarity search)
create extension if not exists vector;

-- Products database with vector embeddings for AI matching
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  brand text not null,
  category text not null,
  price_inr decimal(10,2) not null,
  buy_url text not null,
  platform text not null check (platform in ('nykaa', 'amazon', 'myntra')),
  ingredients text[] default '{}',
  skin_types text[] default '{}',
  concerns text[] default '{}',
  embedding vector(1536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_brand_idx on public.products (brand);
create index if not exists products_category_idx on public.products (category);
create index if not exists products_price_idx on public.products (price_inr);
create index if not exists products_embedding_idx on public.products using ivfflat (embedding vector_cosine_ops) with (lists = 100);

alter table public.products enable row level security;

create policy "Products are publicly readable"
  on public.products for select
  using (true);

-- Community posts and content
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  content text not null,
  image_url text,
  tagged_products uuid[] default '{}',
  tagged_concerns text[] default '{}',
  likes_count int not null default 0,
  comments_count int not null default 0,
  saves_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists posts_user_id_idx on public.posts (user_id);
create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_likes_idx on public.posts (likes_count desc);

alter table public.posts enable row level security;

create policy "Posts are publicly readable"
  on public.posts for select
  using (true);

create policy "Users can manage own posts"
  on public.posts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Skin photo progress tracker (Pro feature)
create table if not exists public.skin_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  photo_url text not null,
  captured_at timestamptz not null default now(),
  analysis_result jsonb,
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists skin_photos_user_id_idx on public.skin_photos (user_id);
create index if not exists skin_photos_captured_at_idx on public.skin_photos (captured_at desc);

alter table public.skin_photos enable row level security;

create policy "Users can manage own skin photos"
  on public.skin_photos for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Public skin photos are readable"
  on public.skin_photos for select
  using (is_public = true);

-- Subscription management for Glow Pro
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  plan text not null check (plan in ('pro_monthly', 'pro_yearly')),
  status text not null check (status in ('active', 'cancelled', 'expired', 'pending')),
  razorpay_subscription_id text,
  started_at timestamptz not null default now(),
  ends_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id)
);

create index if not exists subscriptions_user_id_idx on public.subscriptions (user_id);
create index if not exists subscriptions_status_idx on public.subscriptions (status);

alter table public.subscriptions enable row level security;

create policy "Users can read own subscription"
  on public.subscriptions for select
  using (auth.uid() = user_id);

create policy "Service role can manage subscriptions"
  on public.subscriptions for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- Post likes and engagement
create table if not exists public.post_likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create index if not exists post_likes_post_id_idx on public.post_likes (post_id);
create index if not exists post_likes_user_id_idx on public.post_likes (user_id);

alter table public.post_likes enable row level security;

create policy "Users can manage own likes"
  on public.post_likes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Post saves/bookmarks
create table if not exists public.post_saves (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create index if not exists post_saves_post_id_idx on public.post_saves (post_id);
create index if not exists post_saves_user_id_idx on public.post_saves (user_id);

alter table public.post_saves enable row level security;

create policy "Users can manage own saves"
  on public.post_saves for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Functions to update post counts automatically
create or replace function public.increment_post_likes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.posts 
  set likes_count = likes_count + 1 
  where id = new.post_id;
  return new;
end;
$$;

create or replace function public.decrement_post_likes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.posts 
  set likes_count = likes_count - 1 
  where id = old.post_id;
  return old;
end;
$$;

-- Triggers for post likes
drop trigger if exists increment_post_likes_trigger on public.post_likes;
create trigger increment_post_likes_trigger
  after insert on public.post_likes
  for each row execute function public.increment_post_likes();

drop trigger if exists decrement_post_likes_trigger on public.post_likes;
create trigger decrement_post_likes_trigger
  after delete on public.post_likes
  for each row execute function public.decrement_post_likes();

-- Helper function to check if user is Pro
create or replace function public.is_user_pro(p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.subscriptions 
    where user_id = p_user_id 
    and status = 'active' 
    and ends_at > now()
  );
$$;

-- Update user is_pro flag based on subscription
create or replace function public.update_user_pro_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or tg_op = 'UPDATE' then
    update public.users 
    set is_pro = public.is_user_pro(new.user_id)
    where id = new.user_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.users 
    set is_pro = public.is_user_pro(old.user_id)
    where id = old.user_id;
    return old;
  end if;
  return null;
end;
$$;

-- Trigger to update user pro status
drop trigger if exists update_user_pro_status_trigger on public.subscriptions;
create trigger update_user_pro_status_trigger
  after insert or update or delete on public.subscriptions
  for each row execute function public.update_user_pro_status();
