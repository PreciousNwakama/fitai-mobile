alter table public.body_reports
  add column if not exists hip_cm numeric,
  add column if not exists workout_days_per_week numeric;;
