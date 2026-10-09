begin;
do $$
declare a uuid; b uuid; target uuid; message uuid; kind text; path text;
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users where id<>a order by created_at limit 1;
  if b is null then raise exception 'Two accounts required'; end if;
  perform set_config('peefit.album_a',a::text,true); perform set_config('peefit.album_b',b::text,true);
  foreach kind in array array['private','group'] loop
    target := gen_random_uuid(); message := gen_random_uuid();
    perform set_config('peefit.album_'||kind,target::text,true); perform set_config('peefit.message_'||kind,message::text,true);
    insert into message_threads(id,user1_id,user2_id,thread_type,created_by) values(target,a,case when kind='private' then b else null end,kind,a);
    if kind='group' then insert into message_thread_members(thread_id,user_id,role) values(target,a,'owner'),(target,b,'member'); end if;
    for i in 0..2 loop
      path := a::text||'/'||target::text||'/'||message::text||'_'||i||'.jpg';
      insert into storage.objects(bucket_id,name,owner) values('message_media',path,a);
    end loop;
  end loop;
  perform set_config('request.jwt.claim.sub',a::text,true);
end $$;
set local role authenticated;
do $$
declare target uuid; message uuid; kind text; path text; items jsonb; before_count bigint;
begin
  foreach kind in array array['private','group'] loop
    target := current_setting('peefit.album_'||kind)::uuid; message := current_setting('peefit.message_'||kind)::uuid; items := '[]';
    for i in 0..2 loop
      path := auth.uid()::text||'/'||target::text||'/'||message::text||'_'||i||'.jpg';
      items := items||jsonb_build_array(jsonb_build_object('type','image','uri','https://fixture.invalid/storage/v1/object/sign/message_media/'||path||'?token=fixture','storagePath',path));
    end loop;
    insert into messages(id,thread_id,sender_id,receiver_id,content,message_type,media_attachments)
    values(message,target,auth.uid(),case when kind='private' then current_setting('peefit.album_b')::uuid else null end,'one caption','album',items);
    if (select count(*) from messages where thread_id=target)<>1 then raise exception 'Album split into messages'; end if;
    if (select media_attachments->2->>'storagePath' from messages where id=message) not like '%_2.jpg' then raise exception 'Attachment order lost'; end if;
    update messages set content=null where id=message;
    if not exists(select 1 from messages where id=message and content is null and jsonb_array_length(media_attachments)=3) then raise exception 'Album without caption rejected'; end if;
    select count(*) into before_count from messages where thread_id=target;
    begin
      insert into messages(thread_id,sender_id,receiver_id,content,message_type,media_attachments) values(target,auth.uid(),case when kind='private' then current_setting('peefit.album_b')::uuid else null end,'invalid','album',items);
      raise exception 'Foreign message attachment paths accepted';
    exception when raise_exception then
      if sqlerrm='Foreign message attachment paths accepted' then raise; end if;
    end;
    if (select count(*) from messages where thread_id=target)<>before_count then raise exception 'Failed album left partial message'; end if;
  end loop;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.album_b'),true);
do $$ begin
  if (select count(*) from messages where id in (current_setting('peefit.message_private')::uuid,current_setting('peefit.message_group')::uuid))<>2 then raise exception 'Recipient cannot read both albums'; end if;
  if (select count(*) from storage.objects where bucket_id='message_media' and (storage.foldername(name))[2] in (current_setting('peefit.album_private'),current_setting('peefit.album_group')))<>6 then raise exception 'Recipient media visibility incomplete'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.album_a'),true);
do $$ begin
  if not recall_direct_message(current_setting('peefit.message_private')::uuid) or not recall_direct_message(current_setting('peefit.message_group')::uuid) then raise exception 'Album recall failed'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.album_b'),true);
do $$ begin
  if exists(select 1 from messages where id in (current_setting('peefit.message_private')::uuid,current_setting('peefit.message_group')::uuid) and media_attachments is not null) then raise exception 'Recall retained attachments'; end if;
  if exists(select 1 from storage.objects where bucket_id='message_media' and (storage.foldername(name))[2] in (current_setting('peefit.album_private'),current_setting('peefit.album_group'))) then raise exception 'Recalled album remains renewable by recipient'; end if;
end $$;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
do $$ begin
  if exists(select 1 from storage.objects where bucket_id='message_media' and (storage.foldername(name))[2] in (current_setting('peefit.album_private'),current_setting('peefit.album_group'))) then raise exception 'Unrelated account can read album'; end if;
end $$;
select 'PASS: private/group three-photo albums, single caption/row, ordering, atomic rejection, recipient storage access and outsider denial; all fixtures rolled back' result;
reset role;
rollback;
