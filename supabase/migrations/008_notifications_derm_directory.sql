-- Notification preferences, dermatologist directory seeds
-- Requires public.profiles (run 005b_profiles_compat.sql first if missing).

-- Create profiles if somehow still missing (idempotent safety net)
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  full_name text,
  avatar_url text,
  email text,
  is_pro boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Dermatologists table may not exist yet on some installs
create table if not exists public.dermatologists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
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
  updated_at timestamptz not null default now()
);

-- Allow directory-only dermatologist rows (no linked auth user)
do $$
begin
  alter table public.dermatologists alter column user_id drop not null;
exception
  when others then null;
end $$;

create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  am_reminder_enabled boolean not null default true,
  am_reminder_time text not null default '08:00',
  pm_reminder_enabled boolean not null default true,
  pm_reminder_time text not null default '20:00',
  timezone text not null default 'Asia/Kolkata',
  weekly_reports_enabled boolean not null default true,
  weekly_report_day text not null default 'Sunday',
  weekly_report_time text not null default '18:00',
  pro_reminders_enabled boolean not null default true,
  community_notifications_enabled boolean not null default true,
  email_notifications_enabled boolean not null default true,
  last_am_sent_at timestamptz,
  last_pm_sent_at timestamptz,
  last_weekly_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

drop policy if exists "own notification preferences" on public.notification_preferences;
create policy "own notification preferences" on public.notification_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.dermatologists enable row level security;

drop policy if exists "Dermatologists are publicly readable" on public.dermatologists;
create policy "Dermatologists are publicly readable"
  on public.dermatologists for select
  using (true);

-- Seed verified directory doctors (stable IDs for booking text FK)
insert into public.dermatologists (
  id, name, credentials, specializations, experience_years, rating,
  consultation_fee, bio, languages, verified, consultation_methods
)
values
  (
    'a1000000-0000-4000-8000-000000000001',
    'Anjali Sharma',
    'MD, Dermatologist',
    array['Acne','Anti-Aging','Pigmentation'],
    12, 4.8, 1500,
    'Dr. Sharma specializes in cosmetic dermatology with over 12 years of experience treating Indian skin types.',
    array['English','Hindi','Gujarati'],
    true,
    array['video','chat']
  ),
  (
    'a1000000-0000-4000-8000-000000000002',
    'Rahul Patel',
    'MBBS, DVD',
    array['Sensitive Skin','Eczema','Psoriasis'],
    8, 4.9, 1200,
    'Dr. Patel is an expert in treating sensitive skin conditions and allergic reactions common in the Indian climate.',
    array['English','Hindi','Marathi'],
    true,
    array['video','chat']
  ),
  (
    'a1000000-0000-4000-8000-000000000003',
    'Priya Nair',
    'MD, FAAD',
    array['Hair Disorders','Nail Disorders','General Dermatology'],
    15, 4.7, 1800,
    'Dr. Nair has extensive experience in treating hair and nail disorders specific to Indian patients.',
    array['English','Hindi','Malayalam','Tamil'],
    true,
    array['video','chat']
  ),
  (
    'a1000000-0000-4000-8000-000000000004',
    'Vikram Mehta',
    'MD, FRCP',
    array['Skin Cancer','Dermatosurgery','Cosmetic Procedures'],
    20, 4.9, 2000,
    'Dr. Mehta is a renowned dermatosurgeon with expertise in both medical and cosmetic procedures.',
    array['English','Hindi','Gujarati','Punjabi'],
    true,
    array['video','in_person']
  )
on conflict (id) do nothing;
