-- Sponsor marketplace packages catalog

create table if not exists public.sponsor_packages (
  id text primary key,
  name text not null,
  price integer not null default 0,
  duration text not null default '30 days',
  features text[] not null default '{}',
  impressions integer not null default 0,
  influencer_slots integer not null default 0,
  description text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.sponsor_packages enable row level security;

drop policy if exists "public read active sponsor packages" on public.sponsor_packages;
create policy "public read active sponsor packages" on public.sponsor_packages
  for select using (is_active = true);

insert into public.sponsor_packages (
  id, name, price, duration, features, impressions, influencer_slots, description, sort_order
) values
  (
    'starter',
    'Starter Package',
    25000,
    '30 days',
    array[
      '5 verified influencers',
      '100K total impressions',
      'Content creation guidance',
      'Performance tracking',
      'Basic analytics dashboard'
    ],
    100000,
    5,
    'Perfect for brands new to influencer marketing',
    1
  ),
  (
    'growth',
    'Growth Package',
    75000,
    '60 days',
    array[
      '15 verified influencers',
      '500K total impressions',
      'Content strategy consultation',
      'Advanced analytics',
      'A/B testing support',
      'Priority support'
    ],
    500000,
    15,
    'Ideal for growing brands looking to scale',
    2
  ),
  (
    'premium',
    'Premium Package',
    200000,
    '90 days',
    array[
      '50 verified influencers',
      '2M total impressions',
      'Full-service campaign management',
      'Custom content creation',
      'Video production support',
      'Dedicated account manager',
      'Advanced ROI tracking',
      'Brand safety guarantees'
    ],
    2000000,
    50,
    'Comprehensive solution for established brands',
    3
  ),
  (
    'enterprise',
    'Enterprise Package',
    500000,
    '180 days',
    array[
      'Unlimited influencer partnerships',
      '5M+ total impressions',
      'White-label campaign portal',
      'Custom integrations',
      'Exclusive influencer access',
      'Full creative team support',
      'Multi-platform campaigns',
      'Advanced attribution modeling',
      'Quarterly strategy reviews'
    ],
    5000000,
    100,
    'Tailored solutions for enterprise brands',
    4
  )
on conflict (id) do update set
  name = excluded.name,
  price = excluded.price,
  duration = excluded.duration,
  features = excluded.features,
  impressions = excluded.impressions,
  influencer_slots = excluded.influencer_slots,
  description = excluded.description,
  sort_order = excluded.sort_order,
  is_active = true;
