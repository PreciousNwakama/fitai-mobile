alter table public.community_comments
  add column if not exists parent_comment_id uuid references public.community_comments(id) on delete cascade;

create index if not exists community_comments_parent_comment_id_idx
  on public.community_comments(parent_comment_id, created_at);

create table if not exists public.community_comment_likes (
  comment_id uuid not null references public.community_comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

alter table public.community_comment_likes enable row level security;

drop policy if exists "Audience can read community comment likes" on public.community_comment_likes;
create policy "Audience can read community comment likes" on public.community_comment_likes for select
  using (
    exists (
      select 1
      from public.community_comments c
      join public.community_posts p on p.id = c.post_id
      where c.id = comment_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
    )
  );

drop policy if exists "Users can insert visible community comment likes" on public.community_comment_likes;
create policy "Users can insert visible community comment likes" on public.community_comment_likes for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.community_comments c
      join public.community_posts p on p.id = c.post_id
      where c.id = comment_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
    )
  );

drop policy if exists "Users can delete own community comment likes" on public.community_comment_likes;
create policy "Users can delete own community comment likes" on public.community_comment_likes for delete
  using (auth.uid() = user_id);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'community_comment_likes'
    ) then
    alter publication supabase_realtime add table public.community_comment_likes;
  end if;
end $$;
