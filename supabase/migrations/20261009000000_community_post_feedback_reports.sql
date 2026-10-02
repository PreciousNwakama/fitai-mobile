create table if not exists public.community_post_feedback (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  signal text not null check (signal in ('interested', 'not_interested')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create index if not exists community_post_feedback_ranking_idx
  on public.community_post_feedback(user_id, signal, author_id, category);

alter table public.community_post_feedback enable row level security;
drop policy if exists "Users can read own post feedback" on public.community_post_feedback;
create policy "Users can read own post feedback" on public.community_post_feedback for select using (auth.uid() = user_id);
drop policy if exists "Users can create own post feedback" on public.community_post_feedback;
create policy "Users can create own post feedback" on public.community_post_feedback for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update own post feedback" on public.community_post_feedback;
create policy "Users can update own post feedback" on public.community_post_feedback for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own post feedback" on public.community_post_feedback;
create policy "Users can delete own post feedback" on public.community_post_feedback for delete using (auth.uid() = user_id);

create table if not exists public.community_post_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid references public.community_posts(id) on delete set null,
  reported_author_id uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('spam', 'nudity', 'hate', 'bullying', 'scam', 'violence', 'false_information', 'other')),
  status text not null default 'pending' check (status in ('pending', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (reporter_id, post_id)
);

create index if not exists community_post_reports_moderation_idx
  on public.community_post_reports(status, created_at desc);

alter table public.community_post_reports enable row level security;
drop policy if exists "Users can read own post reports" on public.community_post_reports;
create policy "Users can read own post reports" on public.community_post_reports for select using (auth.uid() = reporter_id);
drop policy if exists "Users can create own post reports" on public.community_post_reports;
create policy "Users can create own post reports" on public.community_post_reports for insert with check (auth.uid() = reporter_id);

create or replace function public.validate_community_post_signal()
returns trigger language plpgsql security definer set search_path = public as $$
declare target public.community_posts;
begin
  select * into target from public.community_posts where id = new.post_id;
  if target.id is null or not public.can_view_content(target.user_id, target.audience_scope, 'post', target.id, new.user_id) then
    raise exception 'Post is unavailable';
  end if;
  new.author_id := target.user_id;
  new.category := coalesce(target.category, 'general');
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.validate_community_post_signal() from public;
drop trigger if exists validate_community_post_signal_trigger on public.community_post_feedback;
create trigger validate_community_post_signal_trigger before insert or update on public.community_post_feedback
for each row execute function public.validate_community_post_signal();

create or replace function public.validate_community_post_report()
returns trigger language plpgsql security definer set search_path = public as $$
declare target public.community_posts;
begin
  select * into target from public.community_posts where id = new.post_id;
  if target.id is null or not public.can_view_content(target.user_id, target.audience_scope, 'post', target.id, new.reporter_id) then
    raise exception 'Post is unavailable';
  end if;
  new.reported_author_id := target.user_id;
  return new;
end;
$$;
revoke all on function public.validate_community_post_report() from public;
drop trigger if exists validate_community_post_report_trigger on public.community_post_reports;
create trigger validate_community_post_report_trigger before insert on public.community_post_reports
for each row execute function public.validate_community_post_report();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'community_post_feedback') then
      alter publication supabase_realtime add table public.community_post_feedback;
    end if;
  end if;
end $$;
