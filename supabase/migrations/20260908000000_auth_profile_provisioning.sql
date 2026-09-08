-- Provision a private profile row for every newly-created auth user.
-- The row intentionally contains onboarding-safe placeholders; the app replaces
-- them with verified user input before onboarding is marked complete.

alter table if exists public.profiles
  add column if not exists handle text,
  add column if not exists bio text;

create unique index if not exists profiles_handle_unique_idx
  on public.profiles (lower(handle))
  where handle is not null;

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  display_name text;
  handle_base text;
  generated_handle text;
begin
  display_name := nullif(trim(coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'FitAI member'
  )), '');

  handle_base := lower(regexp_replace(coalesce(display_name, 'fitai_member'), '[^a-zA-Z0-9]+', '_', 'g'));
  handle_base := trim(both '_' from handle_base);
  if handle_base = '' then
    handle_base := 'fitai_member';
  end if;

  generated_handle := left(handle_base, 15) || '_' || left(replace(new.id::text, '-', ''), 8);

  insert into public.profiles (
    id,
    email,
    full_name,
    age,
    gender,
    height_cm,
    weight_kg,
    goal,
    fitness_goal,
    activity_level,
    daily_calorie_goal,
    daily_protein_goal,
    daily_carbs_goal,
    daily_fat_goal,
    daily_step_goal,
    daily_water_goal,
    units,
    onboarding_step,
    onboarding_completed,
    onboarding_skipped,
    handle,
    created_at,
    updated_at
  ) values (
    new.id,
    new.email,
    display_name,
    0,
    'other',
    0,
    0,
    'Maintain',
    'maintain',
    'sedentary',
    0,
    0,
    80,
    0,
    7000,
    2.5,
    'metric',
    1,
    false,
    false,
    generated_handle,
    now(),
    now()
  )
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_new_user_profile();

-- Backfill accounts created before this trigger was installed. Existing profile
-- rows are never overwritten beyond keeping their email current.
insert into public.profiles (
  id,
  email,
  full_name,
  age,
  gender,
  height_cm,
  weight_kg,
  goal,
  fitness_goal,
  activity_level,
  daily_calorie_goal,
  daily_protein_goal,
  daily_carbs_goal,
  daily_fat_goal,
  daily_step_goal,
  daily_water_goal,
  units,
  onboarding_step,
  onboarding_completed,
  onboarding_skipped,
  handle,
  created_at,
  updated_at
)
select
  u.id,
  u.email,
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(trim(u.raw_user_meta_data ->> 'name'), ''), nullif(split_part(coalesce(u.email, ''), '@', 1), ''), 'FitAI member'),
  0,
  'other',
  0,
  0,
  'Maintain',
  'maintain',
  'sedentary',
  0,
  0,
  80,
  0,
  7000,
  2.5,
  'metric',
  1,
  false,
  false,
  left(coalesce(nullif(trim(both '_' from lower(regexp_replace(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', nullif(split_part(coalesce(u.email, ''), '@', 1), ''), 'fitai_member'), '[^a-zA-Z0-9]+', '_', 'g'))), ''), 'fitai_member'), 15) || '_' || left(replace(u.id::text, '-', ''), 8),
  coalesce(u.created_at, now()),
  now()
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

update public.profiles p
set email = u.email,
    updated_at = now()
from auth.users u
where u.id = p.id
  and p.email is distinct from u.email;
