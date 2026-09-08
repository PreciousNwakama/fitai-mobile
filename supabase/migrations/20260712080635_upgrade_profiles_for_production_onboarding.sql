alter table public.profiles
  add column if not exists fitness_goal text,
  add column if not exists daily_calorie_goal integer,
  add column if not exists daily_protein_goal numeric,
  add column if not exists daily_carbs_goal numeric,
  add column if not exists daily_fat_goal numeric,
  add column if not exists daily_step_goal integer default 10000,
  add column if not exists daily_water_goal numeric default 2.5,
  add column if not exists diet_preference text,
  add column if not exists units text default 'metric';

update public.profiles
set
  full_name = coalesce(nullif(trim(full_name), ''), email, 'FitAI Member'),
  age = coalesce(age, 30),
  gender = case lower(coalesce(gender, 'other'))
    when 'male' then 'male'
    when 'female' then 'female'
    else 'other'
  end,
  height_cm = coalesce(height_cm, 170),
  weight_kg = coalesce(weight_kg, 70),
  fitness_goal = coalesce(
    fitness_goal,
    case goal
      when 'Lose Fat' then 'lose_fat'
      when 'Build Muscle' then 'build_muscle'
      when 'Improve Endurance' then 'improve_endurance'
      when 'Stay Healthy' then 'maintain'
      else 'maintain'
    end
  ),
  activity_level = case activity_level
    when 'Sedentary' then 'sedentary'
    when 'Lightly Active' then 'lightly_active'
    when 'Active' then 'moderately_active'
    when 'Very Active' then 'very_active'
    when 'Extra Active' then 'extra_active'
    when 'sedentary' then 'sedentary'
    when 'lightly_active' then 'lightly_active'
    when 'moderately_active' then 'moderately_active'
    when 'very_active' then 'very_active'
    when 'extra_active' then 'extra_active'
    else 'lightly_active'
  end,
  units = coalesce(units, 'metric'),
  daily_step_goal = coalesce(daily_step_goal, 10000),
  daily_water_goal = coalesce(daily_water_goal, 2.5),
  updated_at = now();

with base as (
  select
    id,
    weight_kg,
    case gender
      when 'male' then (10 * weight_kg + 6.25 * height_cm - 5 * age + 5)
      when 'female' then (10 * weight_kg + 6.25 * height_cm - 5 * age - 161)
      else (10 * weight_kg + 6.25 * height_cm - 5 * age - 78)
    end as bmr,
    case activity_level
      when 'sedentary' then 1.2
      when 'lightly_active' then 1.375
      when 'moderately_active' then 1.55
      when 'very_active' then 1.725
      when 'extra_active' then 1.9
      else 1.375
    end as multiplier,
    fitness_goal
  from public.profiles
), targets as (
  select
    id,
    round(
      case fitness_goal
        when 'lose_fat' then bmr * multiplier - 500
        when 'build_muscle' then bmr * multiplier + 500
        else bmr * multiplier
      end
    )::integer as calories,
    round((weight_kg * 1.8)::numeric, 1) as protein,
    round((weight_kg * 0.8)::numeric, 1) as fat
  from base
)
update public.profiles p
set
  daily_calorie_goal = coalesce(p.daily_calorie_goal, targets.calories),
  daily_protein_goal = coalesce(p.daily_protein_goal, targets.protein),
  daily_fat_goal = coalesce(p.daily_fat_goal, targets.fat),
  daily_carbs_goal = coalesce(p.daily_carbs_goal, round(greatest(((targets.calories - (targets.protein * 4) - (targets.fat * 9)) / 4), 80)::numeric, 1))
from targets
where p.id = targets.id;

alter table public.profiles
  alter column full_name set not null,
  alter column age set not null,
  alter column gender set not null,
  alter column height_cm set not null,
  alter column weight_kg set not null,
  alter column fitness_goal set not null,
  alter column activity_level set not null,
  alter column daily_calorie_goal set not null,
  alter column daily_step_goal set default 10000,
  alter column daily_water_goal set default 2.5,
  alter column units set default 'metric';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_gender_check') then
    alter table public.profiles add constraint profiles_gender_check check (gender in ('male', 'female', 'other'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'profiles_fitness_goal_check') then
    alter table public.profiles add constraint profiles_fitness_goal_check check (fitness_goal in ('lose_fat', 'build_muscle', 'maintain', 'improve_endurance'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'profiles_activity_level_check') then
    alter table public.profiles add constraint profiles_activity_level_check check (activity_level in ('sedentary', 'lightly_active', 'moderately_active', 'very_active', 'extra_active'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'profiles_units_check') then
    alter table public.profiles add constraint profiles_units_check check (units in ('metric', 'imperial'));
  end if;
end $$;

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;

create policy "Users can view own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert own profile" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);;
