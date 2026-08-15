alter table public.workout_logs
  add column if not exists routine_title text,
  add column if not exists goal text,
  add column if not exists completed_at timestamptz;

update public.workout_logs
set
  routine_title = coalesce(routine_title, routine_name),
  completed_at = coalesce(completed_at, logged_at, created_at, now())
where routine_title is null
   or completed_at is null;

alter table public.workout_logs
  alter column routine_title set default 'Workout',
  alter column completed_at set default now();
