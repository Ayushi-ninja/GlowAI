-- GlowAI feature pack: timeline, journal, shelf, twins (pgvector)

create extension if not exists vector;

-- ── Skin DNA Timeline ────────────────────────────────────────────────────────
create table if not exists public.skin_events (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  event_date date not null default current_date,
  event_type text not null,
  event_data jsonb default '{}'::jsonb,
  weather_data jsonb default '{}'::jsonb,
  aqi_data jsonb default '{}'::jsonb,
  skin_rating integer check (skin_rating between 1 and 5),
  created_at timestamptz default now()
);

create index if not exists skin_events_user_date_idx
  on public.skin_events (user_id, event_date desc);

alter table public.skin_events enable row level security;

drop policy if exists "own events" on public.skin_events;
create policy "own events" on public.skin_events
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── Skin Mood Journal ────────────────────────────────────────────────────────
create table if not exists public.skin_journal (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  log_date date not null default current_date,
  skin_rating integer check (skin_rating between 1 and 5),
  skin_feeling text,
  sleep_hours numeric(3,1),
  stress_level integer check (stress_level between 1 and 5),
  water_glasses integer,
  diet_notes text,
  period_day integer,
  completed_am boolean default false,
  completed_pm boolean default false,
  notes text,
  created_at timestamptz default now(),
  unique(user_id, log_date)
);

create index if not exists skin_journal_user_date_idx
  on public.skin_journal (user_id, log_date desc);

alter table public.skin_journal enable row level security;

drop policy if exists "own journal" on public.skin_journal;
create policy "own journal" on public.skin_journal
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── Virtual Shelf ────────────────────────────────────────────────────────────
create table if not exists public.user_shelf (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  product_name text not null,
  brand text,
  category text,
  ingredients text[] default '{}',
  photo_url text,
  added_at timestamptz default now(),
  is_active boolean default true
);

create index if not exists user_shelf_user_idx
  on public.user_shelf (user_id, is_active);

alter table public.user_shelf enable row level security;

drop policy if exists "own shelf" on public.user_shelf;
create policy "own shelf" on public.user_shelf
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── Skin twin embeddings ─────────────────────────────────────────────────────
alter table public.skin_profiles
  add column if not exists embedding vector(384);

-- Optional ANN index — create after you have rows (ivfflat needs data on some PG versions)
-- create index concurrently if not exists skin_profiles_embedding_ivfflat
--   on public.skin_profiles using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- Weather cache (3-hour TTL helper table)
create table if not exists public.weather_cache (
  id uuid default gen_random_uuid() primary key,
  cache_key text not null unique,
  payload jsonb not null default '{}'::jsonb,
  fetched_at timestamptz not null default now()
);

alter table public.weather_cache enable row level security;

drop policy if exists "authenticated read weather cache" on public.weather_cache;
create policy "authenticated read weather cache" on public.weather_cache
  for select using (auth.role() = 'authenticated');

-- Service role inserts via admin client; allow authenticated upsert via RPC if needed
drop policy if exists "authenticated write weather cache" on public.weather_cache;
create policy "authenticated write weather cache" on public.weather_cache
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "authenticated update weather cache" on public.weather_cache;
create policy "authenticated update weather cache" on public.weather_cache
  for update using (auth.role() = 'authenticated');
