begin;
alter table public.message_thread_members add column if not exists alias text check(alias is null or length(alias) between 1 and 50);
alter table public.message_thread_user_state add column if not exists show_nicknames boolean not null default true;

create or replace function public.get_group_personal_settings(target uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb;
begin
  if auth.uid() is null or not exists(select 1 from message_threads t join message_thread_members m on m.thread_id=t.id where t.id=target and t.thread_type='group' and m.user_id=auth.uid()) then
    raise exception 'Conversation unavailable' using errcode='42501';
  end if;
  select jsonb_build_object('alias',m.alias,'muted',coalesce(s.muted_until>now(),false),'pinned',s.pinned_at is not null,'showNicknames',coalesce(s.show_nicknames,true)) into result
    from message_thread_members m left join message_thread_user_state s on s.thread_id=m.thread_id and s.user_id=m.user_id where m.thread_id=target and m.user_id=auth.uid();
  return result;
end $$;
create or replace function public.update_group_personal_settings(target uuid, new_alias text default null, muted boolean default null, pinned boolean default null, show_nicknames boolean default null)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  perform get_group_personal_settings(target);
  if new_alias is not null then
    if length(trim(new_alias))>50 or new_alias ~ '[[:cntrl:]]' then raise exception 'Invalid alias' using errcode='22023'; end if;
    update message_thread_members set alias=nullif(trim(new_alias),'') where thread_id=target and user_id=auth.uid();
  end if;
  insert into message_thread_user_state(thread_id,user_id) values(target,auth.uid()) on conflict do nothing;
  update message_thread_user_state s set
    muted_until=case when muted is null then s.muted_until when muted then '9999-12-31'::timestamptz else null end,
    pinned_at=case when pinned is null then s.pinned_at when pinned then coalesce(s.pinned_at,now()) else null end,
    show_nicknames=coalesce(update_group_personal_settings.show_nicknames,s.show_nicknames), updated_at=now()
    where s.thread_id=target and s.user_id=auth.uid();
  return get_group_personal_settings(target);
end $$;
create or replace function public.get_chat_group(target uuid)
returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('title',t.title,'members',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'handle',p.handle,'avatarUrl',p.avatar_url,'alias',m.alias,'role',m.role)),'[]'::jsonb) from message_thread_members m join profiles p on p.id=m.user_id where m.thread_id=t.id))
  from message_threads t where t.id=target and t.thread_type='group' and exists(select 1 from message_thread_members where thread_id=t.id and user_id=auth.uid());
$$;

create or replace function public.search_group_chat_history(target uuid, search_term text default '', sender uuid default null, from_time timestamptz default null, until_time timestamptz default null, media_only boolean default false, before_time timestamptz default null, before_id uuid default null, page_size integer default 40)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb; cutoff timestamptz; visible_from timestamptz;
begin
  perform get_group_personal_settings(target);
  if length(coalesce(search_term,''))>200 or page_size not between 1 and 100 or (from_time is not null and until_time is not null and from_time>=until_time) or ((before_time is null)<>(before_id is null)) then
    raise exception 'Invalid history filter' using errcode='22023';
  end if;
  select greatest(cleared_before,deleted_at) into cutoff from message_thread_user_state where thread_id=target and user_id=auth.uid();
  select (to_jsonb(m)->>'history_visible_from')::timestamptz into visible_from from message_thread_members m where thread_id=target and user_id=auth.uid();
  select coalesce(jsonb_agg(row.data order by row.created_at desc,row.id desc),'[]'::jsonb) into result from (
    select m.id,m.created_at,jsonb_build_object('id',m.id,'senderId',m.sender_id,'content',coalesce(m.content,''),'createdAt',m.created_at,'kind',m.message_type,'mediaUrl',m.media_url,'mediaType',m.media_type,'attachments',m.media_attachments) data
    from messages m where m.thread_id=target and m.deleted_at is null and m.recalled_at is null
      and not exists(select 1 from chat_message_hidden h where h.message_id=m.id and h.user_id=auth.uid())
      and (cutoff is null or m.created_at>cutoff) and (visible_from is null or m.created_at>=visible_from)
      and (sender is null or m.sender_id=sender) and (from_time is null or m.created_at>=from_time) and (until_time is null or m.created_at<until_time)
      and (trim(coalesce(search_term,''))='' or position(lower(trim(search_term)) in lower(coalesce(m.content,'')))>0)
      and (not media_only or m.media_url is not null or coalesce(jsonb_array_length(m.media_attachments),0)>0)
      and (before_time is null or (m.created_at,m.id)<(before_time,before_id))
    order by m.created_at desc,m.id desc limit page_size+1
  ) row;
  return jsonb_build_object('messages',result,'hasMore',jsonb_array_length(result)>page_size);
end $$;

create or replace function public.chat_notification_push_allowed(target uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from notifications n where n.id=target and (n.user_id=auth.uid() or auth.role()='service_role') and
    (n.type<>'message' or not exists(select 1 from message_threads t join message_thread_user_state s on s.thread_id=t.id
      where t.id::text=n.entity_id and t.thread_type='group' and s.user_id=n.user_id and s.muted_until>now())));
$$;
create or replace function public.enqueue_notification_delivery()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.type='message' and exists(select 1 from message_threads t join message_thread_user_state s on s.thread_id=t.id where t.id::text=new.entity_id and t.thread_type='group' and s.user_id=new.user_id and s.muted_until>now()) then return new; end if;
  insert into notification_delivery_queue(notification_id) values(new.id) on conflict(notification_id) do nothing;
  return new;
end $$;
create or replace function public.notify_direct_message()
returns trigger language plpgsql security definer set search_path=public as $$
declare actor_name text; recipient uuid;
begin
  select coalesce(full_name,'Someone') into actor_name from profiles where id=new.sender_id;
  if new.receiver_id is not null then
    perform create_social_notification(new.receiver_id,new.sender_id,'message',new.thread_id::text,'New message',case when new.message_type='location' then actor_name||' shared a location.' else actor_name||' sent you a message.' end);
  elsif exists(select 1 from message_threads where id=new.thread_id and thread_type='group') then
    for recipient in select user_id from message_thread_members where thread_id=new.thread_id and user_id<>new.sender_id loop
      perform create_social_notification(recipient,new.sender_id,'message',new.thread_id::text,'New message',actor_name||' sent you a message.');
    end loop;
  end if;
  return new;
end $$;
revoke all on function public.get_group_personal_settings(uuid),public.update_group_personal_settings(uuid,text,boolean,boolean,boolean),public.search_group_chat_history(uuid,text,uuid,timestamptz,timestamptz,boolean,timestamptz,uuid,integer),public.chat_notification_push_allowed(uuid) from public;
grant execute on function public.get_group_personal_settings(uuid),public.update_group_personal_settings(uuid,text,boolean,boolean,boolean),public.search_group_chat_history(uuid,text,uuid,timestamptz,timestamptz,boolean,timestamptz,uuid,integer) to authenticated;
grant execute on function public.chat_notification_push_allowed(uuid) to authenticated,service_role;
notify pgrst,'reload schema';
commit;
