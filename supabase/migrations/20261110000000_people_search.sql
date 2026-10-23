-- Separate paged discovery; existing chat directory clients remain unchanged.
create or replace function public.search_peefit_people(search_term text, page_offset integer default 0)
returns table(id uuid, full_name text, handle text, avatar_url text)
language sql stable security definer set search_path=public,pg_temp as $$
 with query as (select lower(trim(leading '@' from trim(coalesce(search_term,'')))) as term),
 candidates as (
 select p.id,p.full_name,p.handle,p.avatar_url,
 case when lower(p.handle)=q.term then 0
      when position(q.term in lower(coalesce(p.handle,'')))>0 then 1 else 2 end as rank
 from profiles p cross join query q
 where auth.uid() is not null and p.id<>auth.uid() and length(q.term)>=2
 and (position(q.term in lower(coalesce(p.handle,'')))>0 or position(q.term in lower(coalesce(p.full_name,'')))>0)
 and not exists(select 1 from message_user_blocks b where (b.blocker_id=auth.uid() and b.blocked_id=p.id) or (b.blocked_id=auth.uid() and b.blocker_id=p.id))
 and not exists(select 1 from social_follows b where b.status='blocked' and ((b.follower_id=auth.uid() and b.following_id=p.id) or (b.following_id=auth.uid() and b.follower_id=p.id)))
 and (p.profile_visibility='public'
 or exists(select 1 from friend_requests f where f.status in ('accepted','pending') and ((f.requester_id=auth.uid() and f.recipient_id=p.id) or (f.recipient_id=auth.uid() and f.requester_id=p.id)))
 or exists(select 1 from social_follows f where f.status='following' and ((f.follower_id=auth.uid() and f.following_id=p.id) or (f.following_id=auth.uid() and f.follower_id=p.id)))
 or exists(select 1 from message_threads t where t.thread_type='private' and ((t.user1_id=auth.uid() and t.user2_id=p.id) or (t.user2_id=auth.uid() and t.user1_id=p.id))))
 ) select c.id,c.full_name,c.handle,c.avatar_url from candidates c
 order by c.rank,lower(coalesce(c.handle,'')),lower(coalesce(c.full_name,'')),c.id
 limit 30 offset greatest(coalesce(page_offset,0),0);
$$;
revoke all on function public.search_peefit_people(text,integer) from public,anon;
grant execute on function public.search_peefit_people(text,integer) to authenticated;
