alter table public.foods add column if not exists image_url text;
alter table public.foods add column if not exists ingredients jsonb;
alter table public.foods add column if not exists nutrition_benefits text;
alter table public.food_logs add column if not exists meal_calorie_target integer;

create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_ml integer not null,
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.daily_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null default current_date,
  total_calories integer not null default 0,
  total_protein numeric not null default 0,
  total_carbs numeric not null default 0,
  total_fat numeric not null default 0,
  total_water_ml integer not null default 0,
  total_steps integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, date)
);

alter table public.water_logs enable row level security;
alter table public.daily_summaries enable row level security;

create index if not exists water_logs_user_id_logged_at_idx on public.water_logs(user_id, logged_at desc);
create unique index if not exists daily_summaries_user_id_date_idx on public.daily_summaries(user_id, date);

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'water_logs' and policyname = 'Users can manage own water logs'
  ) then
    create policy "Users can manage own water logs" on public.water_logs
      for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_summaries' and policyname = 'Users can manage own daily summaries'
  ) then
    create policy "Users can manage own daily summaries" on public.daily_summaries
      for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;
end $$;

do $$
begin
  begin
    alter publication supabase_realtime add table public.water_logs;
  exception when duplicate_object then null;
  end;

  begin
    alter publication supabase_realtime add table public.daily_summaries;
  exception when duplicate_object then null;
  end;
end $$;;
