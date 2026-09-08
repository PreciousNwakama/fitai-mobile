create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  age integer,
  gender text,
  height_cm numeric,
  weight_kg numeric,
  goal text,
  activity_level text,
  onboarding_completed boolean not null default false,
  onboarding_skipped boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  meal_type text not null,
  food_name text not null,
  serving_label text,
  calories integer not null default 0,
  protein_g numeric not null default 0,
  carbs_g numeric not null default 0,
  fat_g numeric not null default 0,
  logged_at timestamptz not null default now()
);

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_title text not null,
  goal text,
  duration_minutes integer,
  completed_at timestamptz not null default now()
);

create table if not exists public.body_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  height_cm numeric,
  weight_kg numeric,
  age integer,
  gender text,
  waist_cm numeric,
  bmi numeric,
  bmr numeric,
  tdee numeric,
  created_at timestamptz not null default now()
);

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  event_type text not null default 'workout',
  starts_at timestamptz not null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.food_logs enable row level security;
alter table public.workouts enable row level security;
alter table public.body_reports enable row level security;
alter table public.calendar_events enable row level security;
alter table public.chat_history enable row level security;

create policy "Users can read own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);

create policy "Users can manage own food logs" on public.food_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can manage own workouts" on public.workouts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can manage own body reports" on public.body_reports
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can manage own calendar events" on public.calendar_events
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can manage own chat history" on public.chat_history
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
;
