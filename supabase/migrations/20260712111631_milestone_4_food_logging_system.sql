create extension if not exists "pgcrypto";

create table if not exists public.foods (
  id uuid primary key default gen_random_uuid(),
  fdc_id text unique,
  name text not null,
  brand text,
  calories_per_100g integer,
  protein_per_100g numeric,
  carbs_per_100g numeric,
  fat_per_100g numeric,
  serving_size text,
  serving_weight_g numeric,
  image_url text,
  source text check (source in ('usda', 'openfoodfacts', 'manual')),
  created_at timestamptz not null default now()
);

alter table public.food_logs add column if not exists food_id uuid;
alter table public.food_logs add column if not exists brand text;
alter table public.food_logs add column if not exists serving_size text;
alter table public.food_logs add column if not exists serving_quantity numeric not null default 1;
alter table public.food_logs add column if not exists serving_weight_g numeric;
alter table public.food_logs add column if not exists protein_grams numeric;
alter table public.food_logs add column if not exists carbs_grams numeric;
alter table public.food_logs add column if not exists fat_grams numeric;
alter table public.food_logs add column if not exists barcode text;
alter table public.food_logs add column if not exists is_favorite boolean not null default false;
alter table public.food_logs add column if not exists created_at timestamptz not null default now();
alter table public.food_logs add column if not exists updated_at timestamptz not null default now();

update public.food_logs
set
  serving_size = coalesce(serving_size, serving_label),
  protein_grams = coalesce(protein_grams, protein_g),
  carbs_grams = coalesce(carbs_grams, carbs_g),
  fat_grams = coalesce(fat_grams, fat_g),
  updated_at = coalesce(updated_at, now());

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'food_logs_food_id_fkey'
  ) then
    alter table public.food_logs
      add constraint food_logs_food_id_fkey foreign key (food_id) references public.foods(id) on delete set null;
  end if;
end $$;

create table if not exists public.recent_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  food_id uuid references public.foods(id) on delete set null,
  food_name text,
  last_used timestamptz not null default now(),
  usage_count integer not null default 1
);

create table if not exists public.favorite_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  food_id uuid references public.foods(id) on delete cascade,
  food_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  foods jsonb,
  total_calories integer,
  total_protein numeric,
  total_carbs numeric,
  total_fat numeric,
  created_at timestamptz not null default now()
);

alter table public.foods enable row level security;
alter table public.food_logs enable row level security;
alter table public.recent_foods enable row level security;
alter table public.favorite_foods enable row level security;
alter table public.saved_meals enable row level security;

create index if not exists foods_fdc_id_idx on public.foods(fdc_id);
create index if not exists food_logs_user_id_logged_at_idx on public.food_logs(user_id, logged_at desc);
create index if not exists recent_foods_user_id_last_used_idx on public.recent_foods(user_id, last_used desc);
create unique index if not exists recent_foods_user_food_id_idx on public.recent_foods(user_id, food_id);
create index if not exists favorite_foods_user_id_created_at_idx on public.favorite_foods(user_id, created_at desc);
create unique index if not exists favorite_foods_user_food_id_idx on public.favorite_foods(user_id, food_id);
create index if not exists saved_meals_user_id_created_at_idx on public.saved_meals(user_id, created_at desc);

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'foods' and policyname = 'Authenticated users can read cached foods') then
    create policy "Authenticated users can read cached foods" on public.foods
      for select using ((select auth.role()) = 'authenticated');
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'foods' and policyname = 'Authenticated users can cache foods') then
    create policy "Authenticated users can cache foods" on public.foods
      for insert with check ((select auth.role()) = 'authenticated');
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'foods' and policyname = 'Authenticated users can update cached foods') then
    create policy "Authenticated users can update cached foods" on public.foods
      for update using ((select auth.role()) = 'authenticated');
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'recent_foods' and policyname = 'Users can manage own recent foods') then
    create policy "Users can manage own recent foods" on public.recent_foods
      for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'favorite_foods' and policyname = 'Users can manage own favorite foods') then
    create policy "Users can manage own favorite foods" on public.favorite_foods
      for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'saved_meals' and policyname = 'Users can manage own saved meals') then
    create policy "Users can manage own saved meals" on public.saved_meals
      for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;
end $$;;
