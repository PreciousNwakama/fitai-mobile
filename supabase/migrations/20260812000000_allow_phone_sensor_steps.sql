do $$
begin
  if exists (
    select 1
    from information_schema.table_constraints
    where constraint_schema = 'public'
      and table_name = 'daily_steps'
      and constraint_name = 'daily_steps_source_check'
  ) then
    alter table public.daily_steps
      drop constraint daily_steps_source_check;
  end if;
end $$;

alter table public.daily_steps
  add constraint daily_steps_source_check
  check (source in ('phone_sensor', 'healthkit', 'healthconnect', 'manual'));
