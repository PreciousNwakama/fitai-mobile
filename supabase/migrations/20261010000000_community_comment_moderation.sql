create table if not exists public.community_comment_pins (
  comment_id uuid primary key references public.community_comments(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  pinned_by uuid not null references auth.users(id) on delete cascade,
  pinned_at timestamptz not null default now()
);

create index if not exists community_comment_pins_post_id_idx
  on public.community_comment_pins(post_id, pinned_at desc);

alter table public.community_comment_pins enable row level security;

drop policy if exists "Audience can read community comment pins" on public.community_comment_pins;
create policy "Audience can read community comment pins" on public.community_comment_pins for select
  using (
    exists (
      select 1 from public.community_posts p
      where p.id = post_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
    )
  );

drop policy if exists "Post owners can pin community comments" on public.community_comment_pins;
create policy "Post owners can pin community comments" on public.community_comment_pins for insert
  with check (
    auth.uid() = pinned_by
    and exists (
      select 1
      from public.community_comments c
      join public.community_posts p on p.id = c.post_id
      where c.id = comment_id and c.post_id = post_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "Post owners can unpin community comments" on public.community_comment_pins;
create policy "Post owners can unpin community comments" on public.community_comment_pins for delete
  using (
    exists (select 1 from public.community_posts p where p.id = post_id and p.user_id = auth.uid())
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'community_comment_pins'
    ) then
    alter publication supabase_realtime add table public.community_comment_pins;
  end if;
end $$;
