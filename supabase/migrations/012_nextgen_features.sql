-- GlowAI next-gen features: voice diary, skin clock, scans, persona, oracle, after dark

alter table public.profiles
  add column if not exists persona text,
  add column if not exists persona_detected_at timestamptz;

create table if not exists public.voice_diary (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  recorded_at timestamptz default now(),
  transcription text,
  stress_score integer check (stress_score between 0 and 100),
  emotion_valence text,
  audio_features jsonb default '{}'::jsonb,
  sera_insight text,
  next_day_skin_rating integer,
  created_at timestamptz default now()
);

create index if not exists voice_diary_user_idx
  on public.voice_diary (user_id, recorded_at desc);

alter table public.voice_diary enable row level security;
drop policy if exists "own diary" on public.voice_diary;
create policy "own diary" on public.voice_diary
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.skin_schedule (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  wake_time time,
  sleep_time time,
  schedule jsonb default '[]'::jsonb,
  biological_events jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

create index if not exists skin_schedule_user_idx on public.skin_schedule (user_id);

alter table public.skin_schedule enable row level security;
drop policy if exists "own schedule" on public.skin_schedule;
create policy "own schedule" on public.skin_schedule
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.skin_scans (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  scan_date date default current_date,
  zone_scores jsonb default '{}'::jsonb,
  sera_assessment text,
  created_at timestamptz default now()
);

create index if not exists skin_scans_user_idx
  on public.skin_scans (user_id, scan_date desc);

alter table public.skin_scans enable row level security;
drop policy if exists "own scans" on public.skin_scans;
create policy "own scans" on public.skin_scans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.glow_oracles (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  week_start date not null,
  oracle_text text,
  forecast jsonb default '[]'::jsonb,
  warning text,
  celebration text,
  mantra text,
  tip text,
  email_sent boolean default false,
  created_at timestamptz default now(),
  unique(user_id, week_start)
);

alter table public.glow_oracles enable row level security;
drop policy if exists "own oracles" on public.glow_oracles;
create policy "own oracles" on public.glow_oracles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.dark_sessions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  session_date date default current_date,
  confession_type text,
  recovery_plan jsonb default '{}'::jsonb,
  morning_followup_sent boolean default false,
  created_at timestamptz default now()
);

alter table public.dark_sessions enable row level security;
drop policy if exists "own dark sessions" on public.dark_sessions;
create policy "own dark sessions" on public.dark_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.sera_dreams (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  routine_id text,
  descriptions jsonb default '[]'::jsonb,
  image_paths jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

alter table public.sera_dreams enable row level security;
drop policy if exists "own dreams" on public.sera_dreams;
create policy "own dreams" on public.sera_dreams
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
