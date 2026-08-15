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

alter table public.notification_preferences enable row level security;

drop policy if exists "Users can manage own notification preferences" on public.notification_preferences;
create policy "Users can manage own notification preferences"
  on public.notification_preferences
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.notification_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null,
  platform text,
  device_name text,
  updated_at timestamptz not null default now(),
  unique(user_id, token)
);

alter table public.notification_push_tokens enable row level security;

drop policy if exists "Users can manage own notification push tokens" on public.notification_push_tokens;
create policy "Users can manage own notification push tokens"
  on public.notification_push_tokens
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_notification_push_tokens_user_id
  on public.notification_push_tokens(user_id, updated_at desc);
