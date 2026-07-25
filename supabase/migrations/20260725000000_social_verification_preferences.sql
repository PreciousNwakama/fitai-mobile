create table if not exists public.creator_notification_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  creator_id text not null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, creator_id)
);

alter table public.creator_notification_preferences enable row level security;

drop policy if exists "Users can read own creator notification preferences" on public.creator_notification_preferences;
create policy "Users can read own creator notification preferences"
  on public.creator_notification_preferences
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can upsert own creator notification preferences" on public.creator_notification_preferences;
create policy "Users can upsert own creator notification preferences"
  on public.creator_notification_preferences
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own creator notification preferences" on public.creator_notification_preferences;
create policy "Users can update own creator notification preferences"
  on public.creator_notification_preferences
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('verification_documents', 'verification_documents', false)
on conflict (id) do update set public = false;

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  document_path text not null,
  legal_name text not null,
  issuing_country text not null,
  verification_reason text not null,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.verification_requests enable row level security;

drop policy if exists "Users can read own verification requests" on public.verification_requests;
create policy "Users can read own verification requests"
  on public.verification_requests
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can create own verification requests" on public.verification_requests;
create policy "Users can create own verification requests"
  on public.verification_requests
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own pending verification requests" on public.verification_requests;
create policy "Users can update own pending verification requests"
  on public.verification_requests
  for update
  using (auth.uid() = user_id and status = 'pending')
  with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "Users can upload own verification documents" on storage.objects;
create policy "Users can upload own verification documents"
  on storage.objects
  for insert
  with check (
    bucket_id = 'verification_documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can read own verification documents" on storage.objects;
create policy "Users can read own verification documents"
  on storage.objects
  for select
  using (
    bucket_id = 'verification_documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
