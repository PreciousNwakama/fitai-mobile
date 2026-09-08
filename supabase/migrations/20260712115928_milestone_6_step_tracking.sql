create table if not exists public.daily_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  step_count integer not null,
  source text check (source in ('healthkit', 'healthconnect', 'manual')),
  date date default current_date,
  created_at timestamptz not null default now()
);

alter table public.daily_steps enable row level security;

create index if not exists daily_steps_user_id_date_idx on public.daily_steps(user_id, date desc);
create unique index if not exists daily_steps_user_id_date_source_idx on public.daily_steps(user_id, date, source);

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_steps' and policyname = 'Users can manage own daily steps') then
    create policy "Users can manage own daily steps" on public.daily_steps
      for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;
end $$;;
