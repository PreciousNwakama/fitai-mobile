do $$
begin
  if to_regclass('public.body_reports') is not null
    and exists (select 1 from pg_publication where pubname = 'supabase_realtime')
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
