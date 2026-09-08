create table if not exists public.blood_pressure_readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  systolic smallint not null check (systolic between 50 and 300),
  diastolic smallint not null check (diastolic between 30 and 220),
  pulse smallint not null check (pulse between 25 and 240),
  confidence text not null check (confidence in ('low', 'medium', 'manual')),
  source text not null check (source in ('camera_estimate', 'manual_cuff')),
  measured_at timestamptz not null default now(),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists blood_pressure_readings_user_measured_idx
  on public.blood_pressure_readings(user_id, measured_at desc);

alter table public.blood_pressure_readings enable row level security;
drop policy if exists "Users manage own blood pressure readings" on public.blood_pressure_readings;
create policy "Users manage own blood pressure readings"
  on public.blood_pressure_readings
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
