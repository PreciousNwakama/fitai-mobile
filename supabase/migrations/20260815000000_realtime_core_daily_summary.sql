alter table public.daily_summaries
  add column if not exists calories_burned integer not null default 0,
  add column if not exists workout_minutes integer not null default 0,
  add column if not exists net_energy integer not null default 0,
  add column if not exists last_synced_at timestamptz;

alter table public.daily_summaries
  alter column total_workouts set default 0;

create index if not exists idx_daily_summaries_user_date_synced
  on public.daily_summaries(user_id, date desc, last_synced_at desc);
