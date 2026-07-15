create table if not exists public.body_reports_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  report_data jsonb not null,
  created_at timestamp default now()
);

alter table public.body_reports_history enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'body_reports_history'
      and policyname = 'Users can read their own body reports history'
  ) then
    create policy "Users can read their own body reports history"
      on public.body_reports_history for select
      using (auth.uid() = user_id);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'body_reports_history'
      and policyname = 'Users can insert their own body reports history'
  ) then
    create policy "Users can insert their own body reports history"
      on public.body_reports_history for insert
      with check (auth.uid() = user_id);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'body_reports_history'
      and policyname = 'Users can delete their own body reports history'
  ) then
    create policy "Users can delete their own body reports history"
      on public.body_reports_history for delete
      using (auth.uid() = user_id);
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'body_reports_history'
    ) then
    alter publication supabase_realtime add table public.body_reports_history;
  end if;
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_body_reports_history_user_id_created_at
  on public.body_reports_history(user_id, created_at desc);
