create table if not exists public.chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text,
  message text,
  context_snapshot jsonb,
  created_at timestamptz not null default now()
);

alter table public.chat_history add column if not exists content text;
alter table public.chat_history add column if not exists message text;
alter table public.chat_history add column if not exists context_snapshot jsonb;

update public.chat_history
set message = coalesce(message, content)
where message is null;

update public.chat_history
set content = coalesce(content, message)
where content is null;

alter table public.chat_history alter column message set not null;
alter table public.chat_history alter column content set not null;

alter table public.chat_history enable row level security;

drop policy if exists "Users can manage own chat history" on public.chat_history;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'chat_history'
      and policyname = 'Users can read their own chat history'
  ) then
    create policy "Users can read their own chat history"
      on public.chat_history for select
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'chat_history'
      and policyname = 'Users can insert their own chat history'
  ) then
    create policy "Users can insert their own chat history"
      on public.chat_history for insert
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'chat_history'
      and policyname = 'Users can delete their own chat history'
  ) then
    create policy "Users can delete their own chat history"
      on public.chat_history for delete
      using ((select auth.uid()) = user_id);
  end if;
end $$;

create index if not exists idx_chat_history_user_id_created_at
  on public.chat_history(user_id, created_at desc);

do $$
begin
  if to_regclass('public.chat_history') is not null
    and exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'chat_history'
    ) then
    alter publication supabase_realtime add table public.chat_history;
  end if;
exception
  when duplicate_object then null;
end $$;
