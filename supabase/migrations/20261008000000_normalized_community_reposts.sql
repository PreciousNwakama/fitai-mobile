create table if not exists public.community_reposts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, post_id)
);

create index if not exists community_reposts_post_id_created_at_idx
  on public.community_reposts(post_id, created_at desc);
create index if not exists community_reposts_user_id_created_at_idx
  on public.community_reposts(user_id, created_at desc);

alter table public.community_reposts enable row level security;

drop policy if exists "Audience can read community reposts" on public.community_reposts;
create policy "Audience can read community reposts" on public.community_reposts for select
  using (
    exists (
      select 1 from public.community_posts p
      where p.id = post_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
        and (p.user_id = auth.uid() or not p.is_premium or public.has_active_peefit_premium(auth.uid()))
    )
  );

drop policy if exists "Users can create visible community reposts" on public.community_reposts;
create policy "Users can create visible community reposts" on public.community_reposts for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.community_posts p
      where p.id = post_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
        and (p.user_id = auth.uid() or not p.is_premium or public.has_active_peefit_premium(auth.uid()))
    )
  );

drop policy if exists "Users can remove own community reposts" on public.community_reposts;
create policy "Users can remove own community reposts" on public.community_reposts for delete
  using (auth.uid() = user_id);

create or replace function public.notify_community_repost()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
  actor_name text;
begin
  select user_id into owner_id from public.community_posts where id = new.post_id;
  select coalesce(full_name, 'Someone') into actor_name from public.profiles where id = new.user_id;
  perform public.create_social_notification(owner_id, new.user_id, 'repost', new.post_id::text, 'New repost', actor_name || ' reposted your post.');
  return new;
end;
$$;

revoke all on function public.notify_community_repost() from public;

drop trigger if exists community_repost_notification on public.community_reposts;
create trigger community_repost_notification
after insert on public.community_reposts
for each row execute function public.notify_community_repost();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'community_reposts'
    ) then
    alter publication supabase_realtime add table public.community_reposts;
  end if;
end $$;
