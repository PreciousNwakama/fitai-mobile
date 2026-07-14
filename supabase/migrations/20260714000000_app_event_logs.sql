create table if not exists public.app_event_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_name text not null check (
    event_name in (
      'sign_up',
      'log_food',
      'complete_workout',
      'ai_chat',
      'generate_report'
    )
  ),
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.app_event_logs enable row level security;

create policy "Users can insert own app events" on public.app_event_logs
  for insert with check ((select auth.uid()) = user_id);

create policy "Users can read own app events" on public.app_event_logs
  for select using ((select auth.uid()) = user_id);

create index if not exists app_event_logs_user_id_created_at_idx
  on public.app_event_logs(user_id, created_at desc);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'app_event_logs'
    ) then
    alter publication supabase_realtime add table public.app_event_logs;
  end if;
exception
  when duplicate_object then null;
end $$;
