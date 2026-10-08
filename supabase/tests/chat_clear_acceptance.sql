begin;
do $$ declare a uuid; b uuid; t uuid:=gen_random_uuid();
begin
  select p.id,q.id into a,b from profiles p cross join profiles q where p.id<>q.id
    and not exists(select 1 from message_user_blocks where (blocker_id=p.id and blocked_id=q.id) or (blocker_id=q.id and blocked_id=p.id)) limit 1;
  if a is null then raise exception 'Two accounts required'; end if;
  insert into message_threads(id,user1_id,user2_id,thread_type,created_by) values(t,least(a,b),greatest(a,b),'private',a);
  perform set_config('test.thread',t::text,true); perform set_config('test.peer',b::text,true);
  perform set_config('request.jwt.claim.sub',a::text,true);
end $$;
set local role authenticated;
do $$ declare t uuid:=current_setting('test.thread')::uuid; cutoff timestamptz; g uuid; message uuid; owner_id uuid:=auth.uid();
begin
  insert into messages(thread_id,sender_id,receiver_id,content,message_type,created_at)
    values(t,auth.uid(),current_setting('test.peer')::uuid,'clear acceptance','text',now()-interval '1 minute') returning id into message;
  insert into message_thread_user_state(thread_id,user_id,pinned_at,muted_until,marked_unread)
    values(t,auth.uid(),now(),now()+interval '1 day',true);
  cutoff:=clear_chat_history(t);
  if cutoff is null or cutoff>clock_timestamp() then raise exception 'Invalid server cutoff'; end if;
  if not exists(select 1 from message_thread_user_state where thread_id=t and user_id=auth.uid() and cleared_before=cutoff and not marked_unread and pinned_at is not null and muted_until is not null) then raise exception 'Clear overwrote unrelated preferences'; end if;
  if clear_chat_history(t)<cutoff then raise exception 'Clear moved backward'; end if;
  perform set_config('request.jwt.claim.sub',current_setting('test.peer'),true);
  if not exists(select 1 from messages where id=message) then raise exception 'Clear deleted peer history'; end if;
  if exists(select 1 from message_thread_user_state where thread_id=t and user_id=auth.uid() and cleared_before is not null) then raise exception 'Clear changed peer state'; end if;
  insert into messages(thread_id,sender_id,receiver_id,content,message_type,created_at)
    values(t,auth.uid(),owner_id,'after clear','text',clock_timestamp()) returning id into message;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  if not exists(select 1 from messages where id=message and created_at>(select cleared_before from message_thread_user_state where thread_id=t and user_id=auth.uid())) then raise exception 'New message remained hidden'; end if;
  perform set_config('request.jwt.claim.sub',current_setting('test.peer'),true);
  g:=create_chat_group('Clear acceptance group',array[owner_id],gen_random_uuid());
  perform clear_chat_history(g);
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  begin perform clear_chat_history(t); raise exception 'Outsider cleared chat';
    exception when insufficient_privilege then null; end;
end $$;
rollback;
