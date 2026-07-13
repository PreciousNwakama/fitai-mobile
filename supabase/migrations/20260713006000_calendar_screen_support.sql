alter table public.calendar_events
  drop constraint if exists calendar_events_type_check;

alter table public.calendar_events
  add constraint calendar_events_type_check
  check (type in ('workout', 'meal', 'meal_plan', 'reminder'));

create index if not exists idx_calendar_events_user_id_scheduled_date
  on public.calendar_events(user_id, scheduled_date desc);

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
