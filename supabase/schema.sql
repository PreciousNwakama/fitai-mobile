create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null,
  age integer not null,
  gender text not null check (gender in ('male', 'female', 'other')),
  height_cm numeric not null,
  weight_kg numeric not null,
  goal text,
  fitness_goal text not null check (fitness_goal in ('lose_fat', 'build_muscle', 'maintain', 'improve_endurance')),
  activity_level text not null check (activity_level in ('sedentary', 'lightly_active', 'moderately_active', 'very_active', 'extra_active')),
  daily_calorie_goal integer not null,
  daily_protein_goal numeric,
  daily_carbs_goal numeric,
  daily_fat_goal numeric,
  daily_step_goal integer default 10000,
  daily_water_goal numeric default 2.5,
  diet_preference text,
  units text default 'metric' check (units in ('metric', 'imperial')),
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

revoke execute on function public.rls_auto_enable() from anon;
revoke execute on function public.rls_auto_enable() from authenticated;
revoke execute on function public.rls_auto_enable() from public;

create index if not exists food_logs_user_id_logged_at_idx on public.food_logs(user_id, logged_at desc);
create index if not exists workouts_user_id_completed_at_idx on public.workouts(user_id, completed_at desc);
create index if not exists body_reports_user_id_created_at_idx on public.body_reports(user_id, created_at desc);
create index if not exists calendar_events_user_id_starts_at_idx on public.calendar_events(user_id, starts_at);
create index if not exists chat_history_user_id_created_at_idx on public.chat_history(user_id, created_at);

create policy "Users can read own profile" on public.profiles
  for select using ((select auth.uid()) = id);
create policy "Users can insert own profile" on public.profiles
  for insert with check ((select auth.uid()) = id);
create policy "Users can update own profile" on public.profiles
  for update using ((select auth.uid()) = id);

create policy "Users can manage own food logs" on public.food_logs
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own workouts" on public.workouts
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own body reports" on public.body_reports
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own calendar events" on public.calendar_events
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own chat history" on public.chat_history
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
