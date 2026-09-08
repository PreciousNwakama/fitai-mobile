create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  routine_name text not null,
  duration_minutes integer,
  exercises_completed integer,
  total_exercises integer,
  intensity text check (intensity in ('low', 'medium', 'high')),
  notes text,
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.workout_exercise_logs (
  id uuid primary key default gen_random_uuid(),
  workout_log_id uuid references public.workout_logs(id) on delete cascade,
  exercise_name text not null,
  sets_completed integer,
  reps_completed integer,
  weight_used numeric,
  created_at timestamptz not null default now()
);

alter table public.workout_logs enable row level security;
alter table public.workout_exercise_logs enable row level security;

create index if not exists workout_logs_user_id_logged_at_idx on public.workout_logs(user_id, logged_at desc);
create index if not exists workout_exercise_logs_workout_log_id_idx on public.workout_exercise_logs(workout_log_id);

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'workout_logs' and policyname = 'Users can manage own workout logs') then
    create policy "Users can manage own workout logs" on public.workout_logs
      for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'workout_exercise_logs' and policyname = 'Users can manage own workout exercise logs') then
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
  end if;
end $$;;
