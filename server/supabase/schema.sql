-- FindIt AI — Supabase (PostgreSQL) Database Schema
-- Run this SQL script in your Supabase Project SQL Editor before connecting production credentials.

create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  student_id text not null unique,
  password_hash text not null,
  department text not null,
  year text not null,
  role text not null default 'student' check (role in ('student', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_email on public.users (email);
create index if not exists idx_users_student_id on public.users (student_id);

create table if not exists public.lost_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  item_name text not null,
  category text not null,
  description text not null,
  colour text not null,
  brand text not null default '',
  image_url text not null default '',
  image_hash text not null default '',
  image_analysis jsonb,
  last_seen_location text not null,
  lost_at timestamptz not null,
  private_verification_facts text not null default '',
  status text not null default 'open' check (status in ('open', 'matched', 'claim_pending', 'recovered', 'closed', 'flagged')),
  is_flagged boolean not null default false,
  flag_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lost_items_user_id on public.lost_items (user_id);
create index if not exists idx_lost_items_category_status on public.lost_items (category, status);
create index if not exists idx_lost_items_created_at on public.lost_items (created_at desc);

create table if not exists public.found_items (
  id uuid primary key default gen_random_uuid(),
  finder_id uuid not null references public.users(id) on delete cascade,
  category text not null,
  description text not null,
  colour text not null,
  brand text not null default '',
  image_url text not null default '',
  image_hash text not null default '',
  image_analysis jsonb,
  found_location text not null,
  found_at timestamptz not null,
  private_characteristics text not null default '',
  status text not null default 'open' check (status in ('open', 'matched', 'claim_pending', 'recovered', 'closed', 'flagged')),
  is_flagged boolean not null default false,
  flag_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_found_items_finder_id on public.found_items (finder_id);
create index if not exists idx_found_items_category_status on public.found_items (category, status);
create index if not exists idx_found_items_created_at on public.found_items (created_at desc);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  lost_item_id uuid not null references public.lost_items(id) on delete cascade,
  found_item_id uuid not null references public.found_items(id) on delete cascade,
  image_score integer not null check (image_score between 0 and 100),
  description_score integer not null check (description_score between 0 and 100),
  location_score integer not null check (location_score between 0 and 100),
  time_score integer not null check (time_score between 0 and 100),
  overall_score integer not null check (overall_score between 0 and 100),
  confidence_tier text not null check (confidence_tier in ('strong', 'possible', 'low')),
  explanation text not null,
  status text not null default 'pending' check (status in ('pending', 'claimed', 'rejected', 'verified', 'recovered')),
  agent_results jsonb not null default '{}'::jsonb,
  is_simulated_ai boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lost_item_id, found_item_id)
);

create index if not exists idx_matches_overall_score on public.matches (overall_score desc);

create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  claimant_id uuid not null references public.users(id) on delete cascade,
  verification_questions jsonb not null default '[]'::jsonb,
  verification_answers jsonb not null default '[]'::jsonb,
  verification_results jsonb,
  attempt_count integer not null default 0,
  last_attempt_at timestamptz,
  status text not null default 'pending_questions' check (status in ('pending_questions', 'pending_review', 'approved_pending_handover', 'rejected', 'recovered')),
  admin_notes text not null default '',
  handover_code text not null default '',
  recovered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_claims_claimant_id on public.claims (claimant_id);
create index if not exists idx_claims_match_id on public.claims (match_id);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'system',
  link text not null default '/matches',
  related_match_id uuid references public.matches(id) on delete set null,
  related_claim_id uuid references public.claims(id) on delete set null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_read on public.notifications (user_id, is_read, created_at desc);

create table if not exists public.agent_logs (
  id uuid primary key default gen_random_uuid(),
  workflow_id text not null default '',
  stage text not null default '',
  agent_name text not null,
  task text not null,
  input_reference jsonb not null default '{}'::jsonb,
  output jsonb not null default '{}'::jsonb,
  status text not null default 'completed' check (status in ('completed', 'simulated', 'failed')),
  is_simulated_ai boolean not null default false,
  execution_time integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_agent_logs_workflow on public.agent_logs (workflow_id, created_at desc);
create index if not exists idx_agent_logs_agent on public.agent_logs (agent_name, created_at desc);

create table if not exists public.image_analysis_cache (
  id uuid primary key default gen_random_uuid(),
  image_hash text not null unique,
  analysis jsonb not null,
  provider text not null check (provider in ('gemini', 'simulated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
