drop function if exists public.search_chat_directory(text, integer);

create function public.search_chat_directory(search_term text, result_limit integer default 40)
returns table(
  id uuid,
  full_name text,
  handle text,
  avatar_url text,
  relationship text,
  is_frequent boolean,
  last_contacted_at timestamptz
)
language sql
security definer
stable
set search_path = public
as $$
  with private_activity as (
    select
      case when t.user1_id = auth.uid() then t.user2_id else t.user1_id end as profile_id,
      max(t.last_message_at) as last_contacted_at
    from public.message_threads t
    where t.thread_type = 'private'
      and (t.user1_id = auth.uid() or t.user2_id = auth.uid())
    group by 1
  ), relations as (
    select
      case when f.requester_id = auth.uid() then f.recipient_id else f.requester_id end as profile_id,
      'friend'::text as relationship,
      1 as priority
    from public.friend_requests f
    where f.status = 'accepted'
      and (f.requester_id = auth.uid() or f.recipient_id = auth.uid())
    union all
    select f.recipient_id, 'pending_sent', 2
    from public.friend_requests f
    where f.status = 'pending' and f.requester_id = auth.uid()
    union all
    select f.requester_id, 'pending_received', 2
    from public.friend_requests f
    where f.status = 'pending' and f.recipient_id = auth.uid()
    union all
    select sf.following_id, 'following', 3
    from public.social_follows sf
    where sf.follower_id = auth.uid() and sf.status = 'following'
    union all
    select sf.follower_id, 'follower', 4
    from public.social_follows sf
    where sf.following_id = auth.uid() and sf.status = 'following'
    union all
    select pa.profile_id, 'recent', 5 from private_activity pa
  ), ranked_relations as (
    select distinct on (r.profile_id) r.profile_id, r.relationship, r.priority
    from relations r
    where r.profile_id is not null and r.profile_id <> auth.uid()
    order by r.profile_id, r.priority
  ), candidates as (
    select
      p.id,
      coalesce(p.full_name, 'Peefit member') as full_name,
      p.handle,
      p.avatar_url,
      coalesce(rr.relationship, 'member') as relationship,
      pa.last_contacted_at is not null as is_frequent,
      pa.last_contacted_at,
      coalesce(rr.priority, 6) as priority
    from public.profiles p
    left join ranked_relations rr on rr.profile_id = p.id
    left join private_activity pa on pa.profile_id = p.id
    where p.id <> auth.uid()
      and not exists (
        select 1 from public.message_user_blocks b
        where (b.blocker_id = auth.uid() and b.blocked_id = p.id)
           or (b.blocker_id = p.id and b.blocked_id = auth.uid())
      )
      and (
        rr.profile_id is not null
        or (
          length(trim(coalesce(search_term, ''))) >= 2
          and p.profile_visibility = 'public'
        )
      )
      and (
        coalesce(trim(search_term), '') = ''
        or p.full_name ilike '%' || trim(search_term) || '%'
        or p.handle ilike '%' || trim(leading '@' from search_term) || '%'
      )
  )
  select c.id, c.full_name, c.handle, c.avatar_url, c.relationship,
    c.is_frequent, c.last_contacted_at
  from candidates c
  order by
    case when coalesce(trim(search_term), '') = '' and c.is_frequent then 0 else c.priority end,
    c.last_contacted_at desc nulls last,
    lower(coalesce(c.full_name, c.handle, ''))
  limit least(greatest(result_limit, 1), 100);
$$;

revoke all on function public.search_chat_directory(text, integer) from public;
grant execute on function public.search_chat_directory(text, integer) to authenticated;
