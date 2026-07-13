alter table public.daily_summaries
  add column if not exists total_workouts integer not null default 0;

create index if not exists idx_daily_summaries_user_id_date
  on public.daily_summaries(user_id, date desc);

do $$
begin
  if to_regclass('public.daily_summaries') is not null
    and exists (select 1 from pg_publication where pubname = 'supabase_realtime')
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

do $$
begin
  if to_regclass('public.workout_logs') is not null
    and exists (select 1 from pg_publication where pubname = 'supabase_realtime')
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
