-- Preserve every onboarding preference selected by a member while retaining
-- the original primary-value columns used by recommendation queries.

alter table public.profiles
  add column if not exists biggest_barriers text[] not null default '{}',
  add column if not exists preferred_workout_types text[] not null default '{}',
  add column if not exists nutrition_styles text[] not null default '{}';

update public.profiles
set biggest_barriers = case when biggest_barrier is null then '{}' else array[biggest_barrier] end,
    preferred_workout_types = case when preferred_workout_type is null then '{}' else array[preferred_workout_type] end,
    nutrition_styles = case when nutrition_style is null then '{}' else array[nutrition_style] end
where cardinality(biggest_barriers) = 0
   or cardinality(preferred_workout_types) = 0
   or cardinality(nutrition_styles) = 0;

alter table public.profiles drop constraint if exists profiles_biggest_barriers_limit;
alter table public.profiles add constraint profiles_biggest_barriers_limit
  check (cardinality(biggest_barriers) between 0 and 3);
alter table public.profiles drop constraint if exists profiles_workout_types_limit;
alter table public.profiles add constraint profiles_workout_types_limit
  check (cardinality(preferred_workout_types) between 0 and 3);
alter table public.profiles drop constraint if exists profiles_nutrition_styles_limit;
alter table public.profiles add constraint profiles_nutrition_styles_limit
  check (cardinality(nutrition_styles) between 0 and 2);
