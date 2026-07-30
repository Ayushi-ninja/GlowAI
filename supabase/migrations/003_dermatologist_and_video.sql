-- Migration 003: Create Dermatologist, Video Platform, Security Compliance, and DB Optimization Tables
-- Enabling Row Level Security (RLS) and setting up permissive rules.

-- 1. DERMATOLOGIST TABLES
create table if not exists public.dermatologists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  photo_url text,
  specializations text[] default '{}',
  credentials text,
  qualifications jsonb default '[]'::jsonb,
  experience_years int default 0,
  languages text[] default '{}',
  consultation_fee decimal(10,2) default 0.00,
  availability jsonb default '{}'::jsonb,
  rating decimal(3,2) default 5.00,
  review_count int default 0,
  bio text,
  verified boolean not null default false,
  license_number text,
  consultation_methods text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);

alter table public.dermatologists enable row level security;

create policy "Dermatologists are publicly readable"
  on public.dermatologists for select
  using (true);

create policy "Dermatologists can manage own profile"
  on public.dermatologists for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.consultation_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  dermatologist_id uuid references public.dermatologists (id) on delete set null,
  type text not null check (type in ('ai_only', 'ai_assisted', 'human_dermatologist')),
  status text not null check (status in ('active', 'completed', 'cancelled', 'rescheduled')) default 'active',
  scheduled_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  duration_minutes int,
  symptoms jsonb default '[]'::jsonb,
  medical_history jsonb default '{}'::jsonb,
  lifestyle_factors jsonb default '{}'::jsonb,
  photos jsonb default '[]'::jsonb,
  notes text,
  prescription jsonb,
  follow_up_appointments jsonb default '[]'::jsonb,
  cost decimal(10,2) default 0.00,
  payment_status text not null check (payment_status in ('pending', 'paid', 'refunded')) default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.consultation_sessions enable row level security;

create policy "Users can manage own sessions"
  on public.consultation_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Dermatologists can view sessions assigned to them"
  on public.consultation_sessions for select
  using (exists (
    select 1 from public.dermatologists d
    where d.user_id = auth.uid() and d.id = dermatologist_id
  ));

create table if not exists public.skin_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  session_id uuid not null references public.consultation_sessions (id) on delete cascade,
  analysis_type text not null check (analysis_type in ('visual', 'symptom_based', 'comprehensive')),
  skin_type text not null check (skin_type in ('oily', 'dry', 'combination', 'normal', 'sensitive')),
  concerns text[] default '{}',
  severity_scores jsonb default '{}'::jsonb,
  recommendations jsonb default '[]'::jsonb,
  risk_factors jsonb default '[]'::jsonb,
  follow_up_needed boolean default false,
  follow_up_timeline text,
  confidence_score decimal(5,2) not null default 0.00,
  created_at timestamptz not null default now()
);

alter table public.skin_analyses enable row level security;

create policy "Users can view own skin analyses"
  on public.skin_analyses for select
  using (auth.uid() = user_id);

create policy "Users can insert own skin analyses"
  on public.skin_analyses for insert
  with check (auth.uid() = user_id);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  dermatologist_id uuid not null references public.dermatologists (id) on delete cascade,
  session_id uuid references public.consultation_sessions (id) on delete set null,
  date date not null,
  time text not null,
  type text not null check (type in ('virtual', 'in_person')),
  notes text,
  status text not null check (status in ('scheduled', 'cancelled', 'completed')) default 'scheduled',
  created_at timestamptz not null default now()
);

alter table public.appointments enable row level security;

create policy "Users can manage own appointments"
  on public.appointments for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.dermatologist_qa (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  dermatologist_id uuid references public.dermatologists (id) on delete set null,
  title text not null,
  content text not null,
  category text not null,
  status text not null check (status in ('open', 'answered', 'closed')) default 'open',
  upvotes int not null default 0,
  answer text,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.dermatologist_qa enable row level security;

create policy "Q&A threads are publicly readable"
  on public.dermatologist_qa for select
  using (true);

create policy "Users can create and edit own questions"
  on public.dermatologist_qa for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.qa_upvotes (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.dermatologist_qa (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (thread_id, user_id)
);

alter table public.qa_upvotes enable row level security;

create policy "Users can view upvotes"
  on public.qa_upvotes for select
  using (true);

create policy "Users can manage own upvotes"
  on public.qa_upvotes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Functions to update dermatologist Q&A upvote counts automatically
create or replace function public.increment_qa_upvotes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.dermatologist_qa 
  set upvotes = upvotes + 1 
  where id = new.thread_id;
  return new;
end;
$$;

create or replace function public.decrement_qa_upvotes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.dermatologist_qa 
  set upvotes = upvotes - 1 
  where id = old.thread_id;
  return old;
end;
$$;

-- Triggers for Q&A upvotes
drop trigger if exists increment_qa_upvotes_trigger on public.qa_upvotes;
create trigger increment_qa_upvotes_trigger
  after insert on public.qa_upvotes
  for each row execute function public.increment_qa_upvotes();

drop trigger if exists decrement_qa_upvotes_trigger on public.qa_upvotes;
create trigger decrement_qa_upvotes_trigger
  after delete on public.qa_upvotes
  for each row execute function public.decrement_qa_upvotes();


-- 2. CREATOR VIDEO PLATFORM TABLES
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  influencer_id uuid not null references public.influencers (id) on delete cascade,
  title text not null,
  description text,
  file_path text,
  thumbnail_path text,
  duration int not null default 0,
  file_size bigint not null default 0,
  format text not null,
  resolution text,
  status text not null check (status in ('uploading', 'processing', 'ready', 'failed', 'published', 'scheduled', 'archived')) default 'uploading',
  tags text[] default '{}',
  category text not null check (category in ('tutorial', 'review', 'routine', 'tips', 'qna', 'behind_scenes')),
  visibility text not null check (visibility in ('public', 'private', 'unlisted', 'followers_only')) default 'public',
  scheduled_publish_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.videos enable row level security;

create policy "Public videos are publicly readable"
  on public.videos for select
  using (visibility = 'public' and status = 'published');

create policy "Influencers can manage own videos"
  on public.videos for all
  using (exists (
    select 1 from public.influencers i
    where i.id = influencer_id and i.user_id = auth.uid()
  ));

create table if not exists public.video_processing_jobs (
  id text primary key,
  video_id uuid not null references public.videos (id) on delete cascade,
  job_type text not null check (job_type in ('thumbnail_extraction', 'transcription', 'content_analysis', 'quality_enhancement')),
  status text not null check (status in ('pending', 'processing', 'completed', 'failed')) default 'pending',
  progress decimal(5,2) not null default 0.00,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  error_message text,
  result jsonb
);

alter table public.video_processing_jobs enable row level security;

create policy "Influencers can view processing jobs for own videos"
  on public.video_processing_jobs for select
  using (exists (
    select 1 from public.videos v
    join public.influencers i on v.influencer_id = i.id
    where v.id = video_id and i.user_id = auth.uid()
  ));

create table if not exists public.video_analytics (
  video_id uuid primary key references public.videos (id) on delete cascade,
  views int not null default 0,
  unique_views int not null default 0,
  watch_time int not null default 0,
  average_watch_duration int not null default 0,
  engagement_rate decimal(5,2) not null default 0.00,
  likes int not null default 0,
  comments int not null default 0,
  shares int not null default 0,
  saves int not null default 0,
  click_through_rate decimal(5,2) not null default 0.00,
  audience_retention jsonb default '[]'::jsonb,
  demographics jsonb default '{}'::jsonb,
  traffic_sources jsonb default '{}'::jsonb,
  performance_by_time jsonb default '{}'::jsonb
);

alter table public.video_analytics enable row level security;

create policy "Influencers can view analytics for own videos"
  on public.video_analytics for select
  using (exists (
    select 1 from public.videos v
    join public.influencers i on v.influencer_id = i.id
    where v.id = video_id and i.user_id = auth.uid()
  ));


-- 3. SECURITY AND COMPLIANCE TABLES
create table if not exists public.vulnerability_scans (
  id text primary key,
  scan_type text not null check (scan_type in ('automated', 'manual', 'penetration_test')),
  target text not null check (target in ('application', 'infrastructure', 'api', 'database', 'network')),
  status text not null check (status in ('running', 'completed', 'failed', 'scheduled')) default 'scheduled',
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  vulnerabilities jsonb default '[]'::jsonb,
  summary jsonb default '{}'::jsonb
);

alter table public.vulnerability_scans enable row level security;

create policy "Service role can manage vulnerability scans"
  on public.vulnerability_scans for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

create table if not exists public.security_audits (
  id text primary key,
  audit_type text not null check (audit_type in ('compliance', 'security', 'privacy', 'access_control')),
  scope text[] default '{}',
  auditor text not null,
  start_date timestamptz not null default now(),
  end_date timestamptz,
  status text not null check (status in ('planned', 'in_progress', 'completed', 'failed')) default 'planned',
  findings jsonb default '[]'::jsonb,
  compliance_score int not null default 0,
  risk_assessment jsonb default '{}'::jsonb
);

alter table public.security_audits enable row level security;

create policy "Service role can manage security audits"
  on public.security_audits for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

create table if not exists public.security_metrics (
  id uuid primary key default gen_random_uuid(),
  timestamp timestamptz not null default now(),
  authentication jsonb not null default '{}'::jsonb,
  authorization jsonb not null default '{}'::jsonb,
  data_protection jsonb not null default '{}'::jsonb,
  infrastructure jsonb not null default '{}'::jsonb,
  compliance jsonb not null default '{}'::jsonb
);

alter table public.security_metrics enable row level security;

create policy "Service role can manage security metrics"
  on public.security_metrics for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

create table if not exists public.security_policies (
  id text primary key,
  name text not null,
  type text not null check (type in ('password', 'session', 'api', 'data', 'encryption', 'access_control')),
  description text,
  rules jsonb default '[]'::jsonb,
  compliance_standards text[] default '{}',
  last_updated timestamptz not null default now(),
  status text not null check (status in ('active', 'inactive', 'deprecated')) default 'active'
);

alter table public.security_policies enable row level security;

create policy "Service role can manage security policies"
  on public.security_policies for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');


-- 4. DATABASE OPTIMIZATION TABLES
create table if not exists public.database_optimizations (
  id text primary key,
  task_type text not null,
  target_table text,
  status text not null check (status in ('pending', 'running', 'completed', 'failed')) default 'pending',
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  metrics_before jsonb,
  metrics_after jsonb,
  recommendations text[]
);

alter table public.database_optimizations enable row level security;

create policy "Service role can manage database optimizations"
  on public.database_optimizations for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');
