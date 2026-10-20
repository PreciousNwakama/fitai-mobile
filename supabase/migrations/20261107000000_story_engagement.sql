create table public.community_story_likes (
 story_id uuid not null references public.community_stories(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),primary key(story_id,user_id)
);
alter table public.community_story_likes enable row level security;
create policy "View own story likes" on public.community_story_likes for select to authenticated using(user_id=auth.uid());
grant select on public.community_story_likes to authenticated;
revoke insert,update,delete on public.community_story_likes from authenticated,anon;
alter table public.messages add column story_reply_id uuid;

create or replace function public.can_interact_with_story(target uuid,viewer uuid) returns boolean
language sql stable security definer set search_path=public,pg_temp as $$
 select viewer is not null and exists(select 1 from community_stories s where s.id=target and s.expires_at>now()
 and can_view_content(s.user_id,s.audience_scope,'story',s.id,viewer)
 and not exists(select 1 from friend_requests f where f.status='blocked' and((f.requester_id=viewer and f.recipient_id=s.user_id)or(f.recipient_id=viewer and f.requester_id=s.user_id)))
 and not exists(select 1 from social_follows f where f.status='blocked' and((f.follower_id=viewer and f.following_id=s.user_id)or(f.following_id=viewer and f.follower_id=s.user_id))));
$$;
revoke all on function public.can_interact_with_story(uuid,uuid) from public,anon,authenticated;

create or replace function public.get_story_engagement(target uuid,expected_user uuid) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare s community_stories%rowtype;viewer uuid:=auth.uid();begin
 if viewer is null or viewer is distinct from expected_user or not can_interact_with_story(target,viewer)then raise insufficient_privilege;end if;
 select * into s from community_stories where id=target;
 return jsonb_build_object('ownerId',s.user_id,'expiresAt',s.expires_at,'liked',exists(select 1 from community_story_likes where story_id=target and user_id=viewer),
 'count',case when s.user_id=viewer then(select count(*)from community_story_likes where story_id=target)else null end);
end $$;
create or replace function public.set_story_like(target uuid,expected_user uuid,desired boolean) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform get_story_engagement(target,expected_user);
 if desired is null or exists(select 1 from community_stories where id=target and user_id=auth.uid())then raise insufficient_privilege;end if;
 if desired then insert into community_story_likes(story_id,user_id)values(target,auth.uid())on conflict do nothing;
 else delete from community_story_likes where story_id=target and user_id=auth.uid();end if;
 return get_story_engagement(target,expected_user);
end $$;

create or replace function public.resolve_story_reply(target uuid,expected_user uuid) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare viewer uuid:=auth.uid();recipient uuid;thread uuid;begin
 if viewer is null or viewer is distinct from expected_user or not can_interact_with_story(target,viewer)then raise insufficient_privilege;end if;
 select user_id into recipient from community_stories where id=target;
 if recipient=viewer then raise insufficient_privilege;end if;
 select id into thread from message_threads where thread_type='private' and user1_id=least(viewer,recipient)and user2_id=greatest(viewer,recipient);
 if thread is null then
  insert into message_threads(user1_id,user2_id,thread_type,created_by)values(least(viewer,recipient),greatest(viewer,recipient),'private',viewer)on conflict do nothing returning id into thread;
  if thread is null then select id into thread from message_threads where thread_type='private' and user1_id=least(viewer,recipient)and user2_id=greatest(viewer,recipient);end if;
 end if;
 if thread is null then raise insufficient_privilege;end if;
 return jsonb_build_object('threadId',thread,'ownerId',recipient);
end $$;

create or replace function public.validate_story_reply()returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare recipient uuid;t message_threads%rowtype;begin
 if tg_op='UPDATE' then
  if new.story_reply_id is distinct from old.story_reply_id then raise insufficient_privilege;end if;
  return new;
 end if;
 if new.story_reply_id is null then return new;end if;
 if auth.uid() is null or new.sender_id<>auth.uid()or not can_interact_with_story(new.story_reply_id,auth.uid())then raise insufficient_privilege;end if;
 select user_id into recipient from community_stories where id=new.story_reply_id;
 select * into t from message_threads where id=new.thread_id;
 if recipient=auth.uid()or new.receiver_id is distinct from recipient or t.thread_type is distinct from 'private'
 or t.user1_id is distinct from least(recipient,auth.uid())or t.user2_id is distinct from greatest(recipient,auth.uid())
 or new.message_type<>'text' or new.media_url is not null or new.shared_post_id is not null or new.location is not null
 or length(trim(coalesce(new.content,'')))not between 1 and 10000 then raise insufficient_privilege;end if;
 return new;
end $$;
create trigger validate_story_reply before insert or update on public.messages for each row execute function public.validate_story_reply();

create or replace function public.send_story_reply(target uuid,expected_user uuid,request_id uuid,expected_thread uuid,body text)returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare existing messages%rowtype;destination jsonb;begin
 if auth.uid()is null or auth.uid()is distinct from expected_user or request_id is null then raise insufficient_privilege;end if;
 perform pg_advisory_xact_lock(hashtextextended(request_id::text,0));
 select * into existing from messages where id=request_id;
 if existing.id is not null then
  if existing.sender_id<>auth.uid()or existing.story_reply_id is distinct from target or existing.thread_id is distinct from expected_thread then raise insufficient_privilege;end if;
  return to_jsonb(existing);
 end if;
 destination:=resolve_story_reply(target,expected_user);
 if (destination->>'threadId')::uuid is distinct from expected_thread then raise insufficient_privilege;end if;
 insert into messages(id,thread_id,sender_id,receiver_id,content,message_type,story_reply_id)
 values(request_id,expected_thread,auth.uid(),(destination->>'ownerId')::uuid,trim(body),'text',target)returning * into existing;
 return to_jsonb(existing);
end $$;

-- A quote carries an ID, not a permanent copy of protected story media/captions.
create or replace function public.get_story_reply_context(message_id uuid,expected_user uuid)returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare m messages%rowtype;s community_stories%rowtype;begin
 if auth.uid()is null or auth.uid()is distinct from expected_user then raise insufficient_privilege;end if;
 select * into m from messages where id=message_id;
 if m.id is null or m.story_reply_id is null or m.recalled_at is not null or not can_view_chat_message(m.thread_id,m.created_at,m.id)then raise insufficient_privilege;end if;
 select * into s from community_stories where id=m.story_reply_id;
 if s.id is null or not can_interact_with_story(s.id,auth.uid())then return jsonb_build_object('available',false);end if;
 return jsonb_build_object('available',true,'mediaType',s.media_type,'expiresAt',s.expires_at);
end $$;
revoke all on function public.get_story_engagement(uuid,uuid),public.set_story_like(uuid,uuid,boolean),public.resolve_story_reply(uuid,uuid),public.send_story_reply(uuid,uuid,uuid,uuid,text),public.get_story_reply_context(uuid,uuid)from public,anon;
grant execute on function public.get_story_engagement(uuid,uuid),public.set_story_like(uuid,uuid,boolean),public.resolve_story_reply(uuid,uuid),public.send_story_reply(uuid,uuid,uuid,uuid,text),public.get_story_reply_context(uuid,uuid)to authenticated;
