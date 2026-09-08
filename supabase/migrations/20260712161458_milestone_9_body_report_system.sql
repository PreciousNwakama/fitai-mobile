alter table public.body_reports add column if not exists activity_level text;
alter table public.body_reports add column if not exists body_fat_percent numeric;
alter table public.body_reports add column if not exists bmi_category text;
alter table public.body_reports add column if not exists ideal_weight_min_kg numeric;
alter table public.body_reports add column if not exists ideal_weight_max_kg numeric;
alter table public.body_reports add column if not exists recommendations jsonb;
create index if not exists body_reports_user_id_created_at_idx on public.body_reports(user_id, created_at desc);
;
