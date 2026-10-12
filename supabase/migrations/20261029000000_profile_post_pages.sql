-- A single cursor orders authorized posts and reposts together.
create or replace function public.get_profile_post_page(target_profile uuid, before_time timestamptz default null, before_key text default null, page_size integer default 20)
returns jsonb language plpgsql stable security invoker set search_path=public as $$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from get_linked_profile(target_profile) where access_status='available') then
  raise exception 'Profile unavailable' using errcode='42501';
 end if;
 if page_size<1 or page_size>50 or (before_time is null)<>(before_key is null) then raise exception 'Invalid page' using errcode='22023';end if;
 with entries as (
  select 'post:'||p.id as entry_key,p.created_at as event_at,p.id as post_id,false as is_repost from community_posts p where p.user_id=target_profile
  union all
  select 'repost:'||r.id,r.created_at,r.post_id,true from community_reposts r join community_posts p on p.id=r.post_id where r.user_id=target_profile
 ), selected as (
  select * from entries where before_time is null or (event_at,entry_key)<(before_time,before_key)
  order by event_at desc,entry_key desc limit page_size+1
 ), payload as (
  select s.event_at,s.entry_key,to_jsonb(p)||jsonb_build_object('entry_key',s.entry_key,'event_at',s.event_at,'is_repost',s.is_repost) as item
  from selected s join community_posts p on p.id=s.post_id
 ) select jsonb_build_object('total',(select count(*) from entries),'items',coalesce(jsonb_agg(item order by event_at desc,entry_key desc),'[]'::jsonb)) into result from payload;
 return result;
end $$;
revoke all on function public.get_profile_post_page(uuid,timestamptz,text,integer) from public,anon;
grant execute on function public.get_profile_post_page(uuid,timestamptz,text,integer) to authenticated;

-- Read real engagement under the same post/like RLS, without stale cached counters.
create or replace function public.get_post_likes(post_ids uuid[])
returns jsonb language plpgsql stable security invoker set search_path=public as $$
declare result jsonb;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501';end if;
 if cardinality(post_ids)>100 then raise exception 'Too many posts' using errcode='22023';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'likes',(select count(*) from community_likes l where l.post_id=p.id),'liked',exists(select 1 from community_likes l where l.post_id=p.id and l.user_id=auth.uid()))),'[]'::jsonb)
 into result from community_posts p where p.id=any(post_ids);
 return result;
end $$;
revoke all on function public.get_post_likes(uuid[]) from public,anon;
grant execute on function public.get_post_likes(uuid[]) to authenticated;
