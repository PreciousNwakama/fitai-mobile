begin;
do $$ declare a uuid; b uuid; t uuid:=gen_random_uuid();
begin
  select p.id,q.id into a,b from profiles p cross join profiles q where p.id<>q.id
    and not exists(select 1 from message_user_blocks where (blocker_id=p.id and blocked_id=q.id) or (blocker_id=q.id and blocked_id=p.id)) limit 1;
  if a is null then raise exception 'Two unblocked accounts required'; end if;
  insert into message_threads(id,user1_id,user2_id,thread_type,created_by) values(t,least(a,b),greatest(a,b),'private',a);
  perform set_config('test.thread',t::text,true);
  perform set_config('test.sender',a::text,true);
  perform set_config('test.receiver',b::text,true);
  perform set_config('request.jwt.claim.sub',a::text,true);
end $$;
set local role authenticated;
do $$ declare t uuid:=current_setting('test.thread')::uuid; stamp text;
begin
  perform mark_chat_read(t); -- Empty private chat must not fail or write state.
  if exists(select 1 from message_thread_user_state where thread_id=t) then raise exception 'Empty read wrote state'; end if;
  insert into messages(thread_id,sender_id,receiver_id,content,message_type)
    values(t,auth.uid(),current_setting('test.receiver')::uuid,'read-status acceptance','text');
  begin
    insert into messages(id,thread_id,sender_id,receiver_id,content,message_type)
      select id,thread_id,sender_id,receiver_id,content,message_type from messages where thread_id=t limit 1;
    raise exception 'Repeated client ID duplicated message';
  exception when unique_violation then null; end;
  begin
    insert into messages(thread_id,sender_id,receiver_id,content,message_type) values(t,auth.uid(),auth.uid(),'wrong target','text');
    raise exception 'Wrong private recipient accepted';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',current_setting('test.receiver'),true);
  if (select count(*) from messages where thread_id=t)<>1 then raise exception 'Recipient did not receive one message'; end if;
  perform mark_chat_read(t);
  if exists(select 1 from messages where thread_id=t and read_at is null) then raise exception 'Private read receipt failed'; end if;
  select ctid::text into stamp from message_thread_user_state where thread_id=t and user_id=auth.uid();
  if stamp is null then raise exception 'Read watermark missing'; end if;
  perform mark_chat_read(t);
  if (select ctid::text from message_thread_user_state where thread_id=t and user_id=auth.uid())<>stamp then raise exception 'Repeated read wrote state'; end if;
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  begin perform mark_chat_read(t); raise exception 'Outsider marked read';
  exception when raise_exception then if sqlerrm='Outsider marked read' then raise; end if; end;
end $$;
rollback;
