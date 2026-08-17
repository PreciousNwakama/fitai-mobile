alter table public.profiles
  add column if not exists experience_level text,
  add column if not exists motivation_style text,
  add column if not exists biggest_barrier text,
  add column if not exists preferred_workout_type text,
  add column if not exists nutrition_style text,
  add column if not exists reminder_preference text,
  add column if not exists coach_tone text,
  add column if not exists dashboard_focus text,
  add column if not exists target_weight_kg numeric,
  add column if not exists training_days_per_week integer,
  add column if not exists protein_confidence text,
  add column if not exists cardio_baseline text,
  add column if not exists meal_timing text;

create index if not exists profiles_dashboard_focus_idx
  on public.profiles (dashboard_focus);

