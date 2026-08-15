create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null,
  age integer not null,
  gender text not null check (gender in ('male', 'female', 'other')),
  height_cm numeric not null,
  weight_kg numeric not null,
  goal_weight_kg numeric,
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
  onboarding_step integer not null default 1,
  onboarding_completed boolean not null default false,
  onboarding_skipped boolean not null default false,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists onboarding_step integer not null default 1;
alter table public.profiles add column if not exists goal_weight_kg numeric;
alter table public.profiles add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Avatar images are publicly readable" on storage.objects;
drop policy if exists "Anyone can view avatars" on storage.objects;

create policy "Avatar images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar"
  on storage.objects for insert
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can update their own avatar" on storage.objects;
create policy "Users can update their own avatar"
  on storage.objects for update
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can delete their own avatar" on storage.objects;
create policy "Users can delete their own avatar"
  on storage.objects for delete
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create table if not exists public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  food_id uuid,
  meal_type text not null,
  food_name text not null,
  brand text,
  serving_label text,
  serving_size text,
  serving_quantity numeric not null default 1,
  serving_weight_g numeric,
  calories integer not null default 0,
  protein_g numeric not null default 0,
  protein_grams numeric,
  carbs_g numeric not null default 0,
  carbs_grams numeric,
  fat_g numeric not null default 0,
  fat_grams numeric,
  barcode text,
  is_favorite boolean not null default false,
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.foods (
  id uuid primary key default gen_random_uuid(),
  fdc_id text unique,
  name text not null,
  brand text,
  calories_per_100g integer,
  protein_per_100g numeric,
  carbs_per_100g numeric,
  fat_per_100g numeric,
  serving_size text,
  serving_weight_g numeric,
  image_url text,
  ingredients jsonb,
  nutrition_benefits text,
  source text check (source in ('usda', 'openfoodfacts', 'manual')),
  created_at timestamptz not null default now()
);

create table if not exists public.recent_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  food_id uuid references public.foods(id) on delete set null,
  food_name text,
  last_used timestamptz not null default now(),
  usage_count integer not null default 1
);

create table if not exists public.favorite_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  food_id uuid references public.foods(id) on delete cascade,
  food_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  foods jsonb,
  total_calories integer,
  total_protein numeric,
  total_carbs numeric,
  total_fat numeric,
  created_at timestamptz not null default now()
);

alter table public.food_logs add column if not exists food_id uuid;
alter table public.food_logs add column if not exists brand text;
alter table public.food_logs add column if not exists serving_size text;
alter table public.food_logs add column if not exists serving_quantity numeric not null default 1;
alter table public.food_logs add column if not exists serving_weight_g numeric;
alter table public.food_logs add column if not exists protein_grams numeric;
alter table public.food_logs add column if not exists carbs_grams numeric;
alter table public.food_logs add column if not exists fat_grams numeric;
alter table public.food_logs add column if not exists barcode text;
alter table public.food_logs add column if not exists is_favorite boolean not null default false;
alter table public.food_logs add column if not exists meal_calorie_target integer;
alter table public.food_logs add column if not exists created_at timestamptz not null default now();
alter table public.food_logs add column if not exists updated_at timestamptz not null default now();
alter table public.foods add column if not exists image_url text;
alter table public.foods add column if not exists ingredients jsonb;
alter table public.foods add column if not exists nutrition_benefits text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'food_logs_food_id_fkey'
  ) then
    alter table public.food_logs
      add constraint food_logs_food_id_fkey foreign key (food_id) references public.foods(id) on delete set null;
  end if;
end $$;

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_title text not null,
  goal text,
  duration_minutes integer,
  completed_at timestamptz not null default now()
);

create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  routine_name text not null,
  routine_title text default 'Workout',
  goal text,
  duration_minutes integer,
  exercises_completed integer,
  total_exercises integer,
  intensity text check (intensity in ('low', 'medium', 'high')),
  notes text,
  logged_at timestamptz not null default now(),
  completed_at timestamptz default now(),
  created_at timestamptz not null default now()
);

alter table public.workout_logs add column if not exists routine_title text default 'Workout';
alter table public.workout_logs add column if not exists goal text;
alter table public.workout_logs add column if not exists completed_at timestamptz default now();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'workout_logs'
    ) then
    alter publication supabase_realtime add table public.workout_logs;
  end if;
exception
  when duplicate_object then null;
end $$;

create table if not exists public.workout_exercise_logs (
  id uuid primary key default gen_random_uuid(),
  workout_log_id uuid references public.workout_logs(id) on delete cascade,
  exercise_name text not null,
  sets_completed integer,
  reps_completed integer,
  weight_used numeric,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  step_count integer not null,
  source text check (source in ('phone_sensor', 'healthkit', 'healthconnect', 'manual')),
  date date default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_ml integer not null,
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'water_logs'
    ) then
    alter publication supabase_realtime add table public.water_logs;
  end if;
exception
  when duplicate_object then null;
end $$;

create table if not exists public.daily_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null default current_date,
  total_calories integer not null default 0,
  total_protein numeric not null default 0,
  total_carbs numeric not null default 0,
  total_fat numeric not null default 0,
  total_water_ml integer not null default 0,
  total_steps integer not null default 0,
  total_workouts integer not null default 0,
  calories_burned integer not null default 0,
  workout_minutes integer not null default 0,
  net_energy integer not null default 0,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, date)
);

alter table public.daily_summaries add column if not exists total_workouts integer not null default 0;
alter table public.daily_summaries add column if not exists calories_burned integer not null default 0;
alter table public.daily_summaries add column if not exists workout_minutes integer not null default 0;
alter table public.daily_summaries add column if not exists net_energy integer not null default 0;
alter table public.daily_summaries add column if not exists last_synced_at timestamptz;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'daily_summaries'
    ) then
    alter publication supabase_realtime add table public.daily_summaries;
  end if;
exception
  when duplicate_object then null;
end $$;

create table if not exists public.body_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  height_cm numeric,
  weight_kg numeric,
  age integer,
  gender text,
  activity_level text,
  waist_cm numeric,
  hip_cm numeric,
  body_fat_percent numeric,
  workout_days_per_week numeric,
  bmi numeric,
  bmi_category text,
  bmr numeric,
  tdee numeric,
  ideal_weight_min_kg numeric,
  ideal_weight_max_kg numeric,
  recommendations jsonb,
  created_at timestamptz not null default now()
);

alter table public.body_reports add column if not exists activity_level text;
alter table public.body_reports add column if not exists body_fat_percent numeric;
alter table public.body_reports add column if not exists hip_cm numeric;
alter table public.body_reports add column if not exists workout_days_per_week numeric;
alter table public.body_reports add column if not exists bmi_category text;
alter table public.body_reports add column if not exists health_category text;
alter table public.body_reports add column if not exists ideal_weight_min_kg numeric;
alter table public.body_reports add column if not exists ideal_weight_max_kg numeric;
alter table public.body_reports add column if not exists recommendations jsonb;
update public.body_reports
set health_category = coalesce(health_category, bmi_category)
where health_category is null;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'body_reports'
    ) then
    alter publication supabase_realtime add table public.body_reports;
  end if;
exception
  when duplicate_object then null;
end $$;

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  event_type text not null default 'workout',
  starts_at timestamptz not null,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.calendar_events add column if not exists description text;
alter table public.calendar_events add column if not exists type text check (type in ('workout', 'meal', 'meal_plan', 'reminder'));
alter table public.calendar_events add column if not exists scheduled_date date;
alter table public.calendar_events add column if not exists start_time time;
alter table public.calendar_events add column if not exists end_time time;
alter table public.calendar_events add column if not exists metadata jsonb;
alter table public.calendar_events add column if not exists synced_to_native boolean not null default false;
update public.calendar_events
set
  type = coalesce(type, event_type),
  scheduled_date = coalesce(scheduled_date, starts_at::date),
  start_time = coalesce(start_time, starts_at::time),
  description = coalesce(description, notes)
where scheduled_date is null or type is null or start_time is null or description is null;
alter table public.calendar_events alter column scheduled_date set not null;
alter table public.calendar_events drop constraint if exists calendar_events_type_check;
alter table public.calendar_events add constraint calendar_events_type_check
  check (type in ('workout', 'meal', 'meal_plan', 'reminder'));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'calendar_events'
    ) then
    alter publication supabase_realtime add table public.calendar_events;
  end if;
exception
  when duplicate_object then null;
end $$;

create table if not exists public.chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text,
  message text,
  context_snapshot jsonb,
  created_at timestamptz not null default now()
);

alter table public.chat_history add column if not exists content text;
alter table public.chat_history add column if not exists message text;
alter table public.chat_history add column if not exists context_snapshot jsonb;
update public.chat_history
set message = coalesce(message, content)
where message is null;
update public.chat_history
set content = coalesce(content, message)
where content is null;
alter table public.chat_history alter column message set not null;
alter table public.chat_history alter column content set not null;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'chat_history'
    ) then
    alter publication supabase_realtime add table public.chat_history;
  end if;
exception
  when duplicate_object then null;
end $$;

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  media_urls jsonb,
  post_type text check (post_type in ('recipe', 'workout_update', 'nutrition_tip', 'general', 'motivation')),
  category text check (category in ('recipes', 'workouts', 'nutrition', 'motivation', 'general')),
  likes_count integer not null default 0,
  comments_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists avatar_url text;
alter table public.community_posts drop constraint if exists community_posts_post_type_check;
alter table public.community_posts add constraint community_posts_post_type_check
  check (post_type in ('recipe', 'workout_update', 'nutrition_tip', 'general', 'motivation'));
alter table public.community_posts drop constraint if exists community_posts_category_check;
alter table public.community_posts add constraint community_posts_category_check
  check (category in ('recipes', 'workouts', 'nutrition', 'motivation', 'general'));

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text,
  created_at timestamptz not null default now()
);

create table if not exists public.community_likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(post_id, user_id)
);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'community_posts'
    ) then
      alter publication supabase_realtime add table public.community_posts;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'community_comments'
    ) then
      alter publication supabase_realtime add table public.community_comments;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'community_likes'
    ) then
      alter publication supabase_realtime add table public.community_likes;
    end if;
  end if;
exception
  when duplicate_object then null;
end $$;

create table if not exists public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade unique,
  plan text check (plan in ('free', 'premium_monthly', 'premium_yearly')),
  status text check (status in ('active', 'expired', 'canceled')),
  start_date timestamptz,
  end_date timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.app_event_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_name text not null check (
    event_name in (
      'sign_up',
      'log_food',
      'complete_workout',
      'ai_chat',
      'generate_report'
    )
  ),
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  step_reminder_enabled boolean not null default true,
  step_reminder_time text not null default '21:00',
  meal_reminder_enabled boolean not null default true,
  meal_reminder_time text not null default '12:00',
  workout_reminder_enabled boolean not null default true,
  workout_reminder_time text not null default '18:00',
  calendar_event_reminders_enabled boolean not null default true,
  community_notifications_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.notification_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null,
  platform text,
  device_name text,
  updated_at timestamptz not null default now(),
  unique(user_id, token)
);

do $$
declare
  target_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach target_table in array array[
      'profiles',
      'foods',
      'food_logs',
      'recent_foods',
      'favorite_foods',
      'saved_meals',
      'daily_summaries',
      'water_logs',
      'workout_logs',
      'chat_history',
      'body_reports',
      'calendar_events',
      'community_posts',
      'community_comments',
      'community_likes',
      'user_subscriptions',
      'app_event_logs',
      'daily_steps',
      'notification_preferences',
      'notification_push_tokens'
    ]
    loop
      if to_regclass(format('public.%I', target_table)) is not null
        and not exists (
          select 1
          from pg_publication_tables
          where pubname = 'supabase_realtime'
            and schemaname = 'public'
            and tablename = target_table
        ) then
        execute format('alter publication supabase_realtime add table public.%I', target_table);
      end if;
    end loop;
  end if;
exception
  when duplicate_object then null;
end $$;

alter table public.profiles enable row level security;
alter table public.foods enable row level security;
alter table public.food_logs enable row level security;
alter table public.recent_foods enable row level security;
alter table public.favorite_foods enable row level security;
alter table public.saved_meals enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_logs enable row level security;
alter table public.workout_exercise_logs enable row level security;
alter table public.daily_steps enable row level security;
alter table public.water_logs enable row level security;
alter table public.daily_summaries enable row level security;
alter table public.body_reports enable row level security;
alter table public.calendar_events enable row level security;
alter table public.chat_history enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_likes enable row level security;
alter table public.user_subscriptions enable row level security;
alter table public.app_event_logs enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notification_push_tokens enable row level security;

revoke execute on function public.rls_auto_enable() from anon;
revoke execute on function public.rls_auto_enable() from authenticated;
revoke execute on function public.rls_auto_enable() from public;

create index if not exists food_logs_user_id_logged_at_idx on public.food_logs(user_id, logged_at desc);
create index if not exists idx_food_logs_user_id_logged_at on public.food_logs(user_id, logged_at desc);
create index if not exists foods_fdc_id_idx on public.foods(fdc_id);
create index if not exists recent_foods_user_id_last_used_idx on public.recent_foods(user_id, last_used desc);
create unique index if not exists recent_foods_user_food_id_idx on public.recent_foods(user_id, food_id);
create index if not exists favorite_foods_user_id_created_at_idx on public.favorite_foods(user_id, created_at desc);
create unique index if not exists favorite_foods_user_food_id_idx on public.favorite_foods(user_id, food_id);
create index if not exists saved_meals_user_id_created_at_idx on public.saved_meals(user_id, created_at desc);
create index if not exists workouts_user_id_completed_at_idx on public.workouts(user_id, completed_at desc);
create index if not exists workout_logs_user_id_logged_at_idx on public.workout_logs(user_id, logged_at desc);
create index if not exists idx_workout_logs_user_id_logged_at on public.workout_logs(user_id, logged_at desc);
create index if not exists workout_exercise_logs_workout_log_id_idx on public.workout_exercise_logs(workout_log_id);
create index if not exists daily_steps_user_id_date_idx on public.daily_steps(user_id, date desc);
create unique index if not exists daily_steps_user_id_date_source_idx on public.daily_steps(user_id, date, source);
create index if not exists water_logs_user_id_logged_at_idx on public.water_logs(user_id, logged_at desc);
create unique index if not exists daily_summaries_user_id_date_idx on public.daily_summaries(user_id, date);
create index if not exists idx_daily_summaries_user_id_date on public.daily_summaries(user_id, date desc);
create index if not exists body_reports_user_id_created_at_idx on public.body_reports(user_id, created_at desc);
create index if not exists idx_body_reports_user_id_created_at on public.body_reports(user_id, created_at desc);
create index if not exists calendar_events_user_id_starts_at_idx on public.calendar_events(user_id, starts_at);
create index if not exists calendar_events_user_id_scheduled_date_idx on public.calendar_events(user_id, scheduled_date);
create index if not exists idx_calendar_events_user_id_scheduled_date on public.calendar_events(user_id, scheduled_date desc);
create index if not exists chat_history_user_id_created_at_idx on public.chat_history(user_id, created_at);
create index if not exists idx_chat_history_user_id_created_at on public.chat_history(user_id, created_at desc);
create index if not exists community_posts_created_at_idx on public.community_posts(created_at desc);
create index if not exists idx_community_posts_created_at on public.community_posts(created_at desc);
create index if not exists community_posts_user_id_created_at_idx on public.community_posts(user_id, created_at desc);
create index if not exists community_comments_post_id_created_at_idx on public.community_comments(post_id, created_at);
create index if not exists idx_community_comments_post_id on public.community_comments(post_id, created_at desc);
create index if not exists community_comments_user_id_created_at_idx on public.community_comments(user_id, created_at desc);
create index if not exists idx_community_likes_post_id on public.community_likes(post_id);
create index if not exists community_likes_user_id_created_at_idx on public.community_likes(user_id, created_at desc);
create index if not exists user_subscriptions_user_id_idx on public.user_subscriptions(user_id);
create index if not exists app_event_logs_user_id_created_at_idx on public.app_event_logs(user_id, created_at desc);
create index if not exists idx_notification_push_tokens_user_id on public.notification_push_tokens(user_id, updated_at desc);

create policy "Users can read own profile" on public.profiles
  for select using ((select auth.uid()) = id);
create policy "Users can insert own profile" on public.profiles
  for insert with check ((select auth.uid()) = id);
create policy "Users can update own profile" on public.profiles
  for update using ((select auth.uid()) = id);

create policy "Users can manage own food logs" on public.food_logs
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Authenticated users can read cached foods" on public.foods
  for select using ((select auth.role()) = 'authenticated');
create policy "Authenticated users can cache foods" on public.foods
  for insert with check ((select auth.role()) = 'authenticated');
create policy "Authenticated users can update cached foods" on public.foods
  for update using ((select auth.role()) = 'authenticated');
create policy "Users can manage own recent foods" on public.recent_foods
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own favorite foods" on public.favorite_foods
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own saved meals" on public.saved_meals
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own workouts" on public.workouts
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own workout logs" on public.workout_logs
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own workout exercise logs" on public.workout_exercise_logs
  for all using (
    exists (
      select 1
      from public.workout_logs
      where workout_logs.id = workout_exercise_logs.workout_log_id
        and workout_logs.user_id = (select auth.uid())
    )
  ) with check (
    exists (
      select 1
      from public.workout_logs
      where workout_logs.id = workout_exercise_logs.workout_log_id
      and workout_logs.user_id = (select auth.uid())
    )
  );
create policy "Users can manage own daily steps" on public.daily_steps
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own water logs" on public.water_logs
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own daily summaries" on public.daily_summaries
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users can manage own notification preferences" on public.notification_preferences
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own notification push tokens" on public.notification_push_tokens
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own body reports" on public.body_reports
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own calendar events" on public.calendar_events
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can read their own chat history" on public.chat_history
  for select using ((select auth.uid()) = user_id);
create policy "Users can insert their own chat history" on public.chat_history
  for insert with check ((select auth.uid()) = user_id);
create policy "Users can delete their own chat history" on public.chat_history
  for delete using ((select auth.uid()) = user_id);

create policy "Users can insert own app events" on public.app_event_logs
  for insert with check ((select auth.uid()) = user_id);
create policy "Users can read own app events" on public.app_event_logs
  for select using ((select auth.uid()) = user_id);

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'community_posts' and policyname = 'Authenticated users can read community posts'
  ) then
    create policy "Authenticated users can read community posts" on public.community_posts
      for select using ((select auth.role()) = 'authenticated');
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'community_posts' and policyname = 'Users can manage own community posts'
  ) then
    create policy "Users can manage own community posts" on public.community_posts
      for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'community_comments' and policyname = 'Authenticated users can read community comments'
  ) then
    create policy "Authenticated users can read community comments" on public.community_comments
      for select using ((select auth.role()) = 'authenticated');
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'community_comments' and policyname = 'Users can manage own community comments'
  ) then
    create policy "Users can manage own community comments" on public.community_comments
      for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'community_likes' and policyname = 'Authenticated users can read community likes'
  ) then
    create policy "Authenticated users can read community likes" on public.community_likes
      for select using ((select auth.role()) = 'authenticated');
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'community_likes' and policyname = 'Users can manage own community likes'
  ) then
    create policy "Users can manage own community likes" on public.community_likes
      for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'user_subscriptions' and policyname = 'Users can read own subscription'
  ) then
    create policy "Users can read own subscription" on public.user_subscriptions
      for select using ((select auth.uid()) = user_id);
  end if;
end $$;
