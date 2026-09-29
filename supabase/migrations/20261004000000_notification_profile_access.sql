-- Secure canonical profile-link lookup. Verification is always read from profiles,
-- never from QR or deep-link content. Inaccessible profiles share one response.
create or replace function public.get_linked_profile(p_profile_id uuid)
returns table (
  access_status text,
  id uuid,
  full_name text,
  avatar_url text,
  handle text,
  bio text,
  cover_url text,
  is_creator boolean,
  is_verified boolean,
  creator_category text,
  follower_count bigint,
  following_count bigint,
  post_count bigint
)
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  viewer_id uuid := auth.uid();
  target public.profiles%rowtype;
  is_friend boolean := false;
  is_blocked boolean := false;
  can_review_notification_actor boolean := false;
begin
  if viewer_id is null or p_profile_id is null then
    return query select 'unavailable'::text, null::uuid, null::text, null::text, null::text, null::text, null::text, false, false, null::text, 0::bigint, 0::bigint, 0::bigint;
    return;
  end if;

  select * into target from public.profiles where profiles.id = p_profile_id;
  if not found then
    return query select 'unavailable'::text, null::uuid, null::text, null::text, null::text, null::text, null::text, false, false, null::text, 0::bigint, 0::bigint, 0::bigint;
    return;
  end if;

  select exists (
    select 1 from public.friend_requests f
    where f.status = 'blocked'
      and ((f.requester_id = viewer_id and f.recipient_id = p_profile_id)
        or (f.requester_id = p_profile_id and f.recipient_id = viewer_id))
  ) or exists (
    select 1 from public.social_follows f
    where f.status = 'blocked'
      and ((f.follower_id = viewer_id and f.following_id = p_profile_id)
        or (f.follower_id = p_profile_id and f.following_id = viewer_id))
  ) into is_blocked;

  if is_blocked then
    return query select 'unavailable'::text, null::uuid, null::text, null::text, null::text, null::text, null::text, false, false, null::text, 0::bigint, 0::bigint, 0::bigint;
    return;
  end if;

  select exists (
    select 1 from public.friend_requests f
    where f.status = 'pending'
      and f.requester_id = p_profile_id
      and f.recipient_id = viewer_id
  ) or exists (
    select 1 from public.social_follows f
    where f.status = 'following'
      and f.follower_id = p_profile_id
      and f.following_id = viewer_id
  ) into can_review_notification_actor;

  select exists (
    select 1 from public.friend_requests f
    where f.status = 'accepted'
      and ((f.requester_id = viewer_id and f.recipient_id = p_profile_id)
        or (f.requester_id = p_profile_id and f.recipient_id = viewer_id))
  ) into is_friend;

  if target.id <> viewer_id
    and target.profile_visibility <> 'public'
    and not (target.profile_visibility = 'friends' and is_friend)
    and not can_review_notification_actor then
    return query select 'unavailable'::text, null::uuid, null::text, null::text, null::text, null::text, null::text, false, false, null::text, 0::bigint, 0::bigint, 0::bigint;
    return;
  end if;

  return query
  select
    'available'::text,
    target.id,
    target.full_name,
    target.avatar_url,
    target.handle,
    target.bio,
    target.cover_url,
    target.is_creator,
    target.is_verified,
    target.creator_category,
    (select count(*) from public.social_follows sf where sf.following_id = target.id and sf.status = 'following'),
    (select count(*) from public.social_follows sf where sf.follower_id = target.id and sf.status = 'following'),
    (select count(*) from public.community_posts cp
      where cp.user_id = target.id
        and public.can_view_content(cp.user_id, cp.audience_scope, 'post', cp.id, viewer_id));
end;
$$;

revoke all on function public.get_linked_profile(uuid) from public;
grant execute on function public.get_linked_profile(uuid) to authenticated;
