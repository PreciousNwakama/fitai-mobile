-- Custom audiences are still friend-based. A selected stranger must not gain
-- access merely because their id appears in an allowlist.
create or replace function public.can_view_content(
  p_owner_id uuid,
  p_audience_scope text,
  p_content_type text,
  p_content_id uuid,
  p_viewer_id uuid default auth.uid()
) returns boolean
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  accepted_friend boolean;
begin
  if p_viewer_id is null then return false; end if;
  if p_content_type = 'story' and exists (
    select 1 from community_stories s
    where s.id = p_content_id and s.expires_at <= now()
  ) then return false; end if;
  if p_owner_id = p_viewer_id then return true; end if;
  if p_audience_scope = 'everyone' then return true; end if;

  accepted_friend := exists (
    select 1 from friend_requests f
    where f.status = 'accepted'
      and ((f.requester_id = p_owner_id and f.recipient_id = p_viewer_id)
        or (f.requester_id = p_viewer_id and f.recipient_id = p_owner_id))
  );

  if p_audience_scope = 'friends' then return accepted_friend; end if;
  if p_audience_scope = 'only_me' then return false; end if;
  if p_audience_scope = 'friends_except' then
    return accepted_friend and not exists (
      select 1 from content_audience_members m
      where m.content_type = p_content_type
        and m.content_id = p_content_id
        and m.viewer_id = p_viewer_id
        and m.relation_type = 'exclude'
    );
  end if;
  if p_audience_scope = 'specific_friends' then
    return accepted_friend and exists (
      select 1 from content_audience_members m
      where m.content_type = p_content_type
        and m.content_id = p_content_id
        and m.viewer_id = p_viewer_id
        and m.relation_type = 'allow'
    );
  end if;

  return false;
end;
$$;

revoke all on function public.can_view_content(uuid, text, text, uuid, uuid) from public;
grant execute on function public.can_view_content(uuid, text, text, uuid, uuid) to authenticated;

-- Comments and likes can only be written when the viewer is allowed to see
-- the parent post. This prevents hidden posts being interacted with by id.
drop policy if exists "Users can manage own community comments" on public.community_comments;
create policy "Users can insert visible community comments" on public.community_comments for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from community_posts p
      where p.id = post_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
    )
  );
create policy "Users can update visible community comments" on public.community_comments for update
  using (
    auth.uid() = user_id
    and exists (
      select 1 from community_posts p
      where p.id = post_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from community_posts p
      where p.id = post_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
    )
  );
create policy "Users can delete own community comments" on public.community_comments for delete
  using (auth.uid() = user_id);

drop policy if exists "Users can manage own community likes" on public.community_likes;
create policy "Users can insert visible community likes" on public.community_likes for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from community_posts p
      where p.id = post_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
    )
  );
create policy "Users can delete own community likes" on public.community_likes for delete
  using (auth.uid() = user_id);
