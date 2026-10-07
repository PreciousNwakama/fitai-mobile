do $$ declare item text;
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    foreach item in array array['message_thread_members','chat_message_hidden'] loop
      if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=item) then
        execute format('alter publication supabase_realtime add table public.%I',item);
      end if;
    end loop;
  end if;
end $$;
