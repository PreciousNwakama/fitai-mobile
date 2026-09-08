create extension if not exists pg_trgm with schema extensions;

create table if not exists public.exercises (
  id text primary key,
  name text not null,
  category text,
  body_part text,
  equipment text,
  target text,
  muscle_group text,
  secondary_muscles text[] default '{}',
  instructions jsonb default '{}'::jsonb,
  instruction_steps jsonb default '{}'::jsonb,
  gif_url text,
  image text,
  media_id text,
  attribution text,
  difficulty text not null default 'beginner' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  workout_type text not null default 'home' check (workout_type in ('home', 'gym', 'studio')),
  source text not null default 'hasaneyldrm/exercises-dataset',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.exercises enable row level security;

drop policy if exists "Anyone can read exercises" on public.exercises;
create policy "Anyone can read exercises"
  on public.exercises
  for select
  using (true);

create index if not exists exercises_workout_type_idx on public.exercises (workout_type);
create index if not exists exercises_difficulty_idx on public.exercises (difficulty);
create index if not exists exercises_category_idx on public.exercises (category);
create index if not exists exercises_body_part_idx on public.exercises (body_part);
create index if not exists exercises_equipment_idx on public.exercises (equipment);
create index if not exists exercises_target_idx on public.exercises (target);
create index if not exists exercises_name_trgm_idx on public.exercises using gin (name extensions.gin_trgm_ops);
