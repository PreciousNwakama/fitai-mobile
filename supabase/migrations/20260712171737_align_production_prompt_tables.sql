create extension if not exists "pgcrypto";

alter table public.body_reports add column if not exists health_category text;
update public.body_reports
set health_category = coalesce(health_category, bmi_category)
where health_category is null;

alter table public.calendar_events add column if not exists description text;
alter table public.calendar_events add column if not exists type text check (type in ('workout', 'meal_plan', 'reminder'));
alter table public.calendar_events add column if not exists scheduled_date date;
alter table public.calendar_events add column if not exists start_time time;
alter table public.calendar_events add column if not exists end_time time;
alter table public.calendar_events add column if not exists metadata jsonb;
alter table public.calendar_events add column if not exists synced_to_native boolean not null default false;
update public.calendar_events
set
  type = coalesce(type, case when event_type in ('workout', 'meal_plan', 'reminder') then event_type else 'workout' end),
  scheduled_date = coalesce(scheduled_date, starts_at::date),
  start_time = coalesce(start_time, starts_at::time),
  description = coalesce(description, notes)
where scheduled_date is null or type is null or start_time is null or description is null;
alter table public.calendar_events alter column scheduled_date set not null;

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  media_urls jsonb,
  post_type text check (post_type in ('recipe', 'workout_update', 'nutrition_tip', 'general')),
  category text check (category in ('recipes', 'workouts', 'nutrition', 'motivation')),
  likes_count integer not null default 0,
  comments_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_likes enable row level security;
alter table public.user_subscriptions enable row level security;

create index if not exists calendar_events_user_id_scheduled_date_idx on public.calendar_events(user_id, scheduled_date);
create index if not exists community_posts_created_at_idx on public.community_posts(created_at desc);
create index if not exists community_posts_user_id_created_at_idx on public.community_posts(user_id, created_at desc);
create index if not exists community_comments_post_id_created_at_idx on public.community_comments(post_id, created_at);
create index if not exists community_comments_user_id_created_at_idx on public.community_comments(user_id, created_at desc);
create index if not exists community_likes_user_id_created_at_idx on public.community_likes(user_id, created_at desc);
create index if not exists user_subscriptions_user_id_idx on public.user_subscriptions(user_id);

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
end $$;;
