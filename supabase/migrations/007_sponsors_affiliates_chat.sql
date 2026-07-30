-- Sponsor campaigns, affiliate click tracking, realtime chat messages
-- Requires public.profiles — create if missing

create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  full_name text,
  avatar_url text,
  email text,
  is_pro boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.sponsor_campaigns (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  brand_name text not null,
  title text not null,
  description text,
  package_type text not null default 'starter',
  budget integer not null default 0,
  start_date date,
  end_date date,
  status text not null default 'draft',
  target_audience text[] default '{}',
  requirements text,
  deliverables text[] default '{}',
  created_at timestamptz default now()
);

create index if not exists sponsor_campaigns_user_id_idx on public.sponsor_campaigns (user_id);

alter table public.sponsor_campaigns enable row level security;

drop policy if exists "own sponsor campaigns" on public.sponsor_campaigns;
create policy "own sponsor campaigns" on public.sponsor_campaigns
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.affiliate_events (
  id uuid default gen_random_uuid() primary key,
  influencer_id uuid references public.influencers(id) on delete cascade not null,
  event_type text not null check (event_type in ('click', 'conversion')),
  product_name text,
  amount_inr numeric(12, 2) default 0,
  commission_inr numeric(12, 2) default 0,
  meta jsonb default '{}',
  created_at timestamptz default now()
);

create index if not exists affiliate_events_influencer_id_idx
  on public.affiliate_events (influencer_id);
create index if not exists affiliate_events_created_at_idx
  on public.affiliate_events (created_at);

alter table public.affiliate_events enable row level security;

drop policy if exists "influencer reads own affiliate events" on public.affiliate_events;
create policy "influencer reads own affiliate events" on public.affiliate_events
  for select using (
    exists (
      select 1 from public.influencers i
      where i.id = affiliate_events.influencer_id and i.user_id = auth.uid()
    )
  );

create table if not exists public.chat_messages (
  id uuid default gen_random_uuid() primary key,
  room_id text not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  content text not null,
  type text not null default 'text',
  metadata jsonb default '{}',
  reactions jsonb default '[]',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists chat_messages_room_id_idx on public.chat_messages (room_id);
create index if not exists chat_messages_created_at_idx on public.chat_messages (created_at);

alter table public.chat_messages enable row level security;

drop policy if exists "authenticated read chat" on public.chat_messages;
create policy "authenticated read chat" on public.chat_messages
  for select using (auth.uid() is not null);

drop policy if exists "authenticated insert own chat" on public.chat_messages;
create policy "authenticated insert own chat" on public.chat_messages
  for insert with check (auth.uid() = user_id);

drop policy if exists "authenticated update own chat" on public.chat_messages;
create policy "authenticated update own chat" on public.chat_messages
  for update using (auth.uid() = user_id);

drop policy if exists "authenticated delete own chat" on public.chat_messages;
create policy "authenticated delete own chat" on public.chat_messages
  for delete using (auth.uid() = user_id);
