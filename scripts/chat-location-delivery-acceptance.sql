-- Exercise the deployed RLS under two real account identities; all fixtures roll back.
begin;
do $$
declare a uuid; b uuid; thread uuid := gen_random_uuid();
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users where id<>a order by created_at limit 1;
  if b is null then raise exception 'Two accounts required'; end if;
  perform set_config('peefit.test_a',a::text,true);
  perform set_config('peefit.test_b',b::text,true);
  perform set_config('peefit.test_thread',thread::text,true);
  perform set_config('peefit.test_message',gen_random_uuid()::text,true);
  perform set_config('request.jwt.claim.sub',a::text,true);
end $$;
set local role authenticated;
insert into message_threads(id,user1_id,user2_id,thread_type,created_by)
values(current_setting('peefit.test_thread')::uuid,current_setting('peefit.test_a')::uuid,current_setting('peefit.test_b')::uuid,'private',auth.uid());
insert into messages(id,thread_id,sender_id,receiver_id,content,message_type,location)
values(current_setting('peefit.test_message')::uuid,current_setting('peefit.test_thread')::uuid,auth.uid(),current_setting('peefit.test_b')::uuid,null,'location','{"latitude":31.38493,"longitude":121.04598}'::jsonb);
do $$ begin
  if not exists(select 1 from messages where id=current_setting('peefit.test_message')::uuid) then raise exception 'Sender cannot read location acknowledgement'; end if;
  if not exists(select 1 from message_threads where id=current_setting('peefit.test_thread')::uuid) then raise exception 'Sender inbox missing thread'; end if;
  begin
    insert into messages(thread_id,sender_id,receiver_id,content) values(current_setting('peefit.test_thread')::uuid,auth.uid(),auth.uid(),'invalid recipient');
    raise exception 'Invalid receiver accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.test_b'),true);
do $$ begin
  if not exists(select 1 from messages where id=current_setting('peefit.test_message')::uuid) then raise exception 'Recipient cannot read delivered message'; end if;
  if not exists(select 1 from message_threads where id=current_setting('peefit.test_thread')::uuid) then raise exception 'Recipient inbox missing thread'; end if;
  perform mark_chat_read(current_setting('peefit.test_thread')::uuid);
end $$;
insert into messages(thread_id,sender_id,receiver_id,content,message_type)
values(current_setting('peefit.test_thread')::uuid,auth.uid(),current_setting('peefit.test_a')::uuid,'acceptance reply','text');
select 'PASS: private location insert, sender acknowledgement, recipient read, reply/read receipts and invalid recipient rejection; rolled back' result;
reset role;
rollback;
