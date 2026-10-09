begin;
do $$
declare a uuid; b uuid; source uuid:=gen_random_uuid(); destination uuid:=gen_random_uuid(); original uuid:=gen_random_uuid(); forwarded uuid:=gen_random_uuid();
begin
 select id into a from auth.users order by created_at limit 1;
 select id into b from auth.users where id<>a order by created_at limit 1;
 if b is null then raise exception 'Two accounts required'; end if;
 perform set_config('peefit.forward_a',a::text,true);perform set_config('peefit.forward_b',b::text,true);
 perform set_config('peefit.forward_source',source::text,true);perform set_config('peefit.forward_destination',destination::text,true);
 perform set_config('peefit.forward_original',original::text,true);perform set_config('peefit.forward_copy',forwarded::text,true);
 insert into message_threads(id,user1_id,thread_type,created_by)values(source,a,'group',a);
 insert into message_thread_members(thread_id,user_id,role)values(source,a,'owner');
 for i in 0..2 loop
  insert into storage.objects(bucket_id,name,owner)values('message_media',a::text||'/'||source::text||'/'||original::text||'_'||i||'.jpg',a);
  insert into storage.objects(bucket_id,name,owner)values('message_media',a::text||'/'||destination::text||'/'||forwarded::text||'_'||i||'.jpg',a);
 end loop;
 perform set_config('request.jwt.claim.sub',a::text,true);
end $$;
set local role authenticated;
insert into message_threads(id,user1_id,user2_id,thread_type,created_by)
values(current_setting('peefit.forward_destination')::uuid,current_setting('peefit.forward_a')::uuid,current_setting('peefit.forward_b')::uuid,'private',auth.uid());
do $$
declare target uuid; message uuid; items jsonb; path text;
begin
 for n in 1..2 loop
  target:=current_setting(case when n=1 then 'peefit.forward_source' else 'peefit.forward_destination' end)::uuid;
  message:=current_setting(case when n=1 then 'peefit.forward_original' else 'peefit.forward_copy' end)::uuid;items:='[]';
  for i in 0..2 loop
   path:=auth.uid()::text||'/'||target::text||'/'||message::text||'_'||i||'.jpg';
   items:=items||jsonb_build_array(jsonb_build_object('type','image','uri','https://fixture.invalid/storage/v1/object/sign/message_media/'||path||'?token=fixture','storagePath',path));
  end loop;
  insert into messages(id,thread_id,sender_id,receiver_id,content,message_type,media_attachments)
  values(message,target,auth.uid(),case when n=2 then current_setting('peefit.forward_b')::uuid else null end,'one caption','album',items);
 end loop;
 begin
  insert into messages(id,thread_id,sender_id,receiver_id,content,message_type,media_attachments)
  select gen_random_uuid(),current_setting('peefit.forward_destination')::uuid,auth.uid(),current_setting('peefit.forward_b')::uuid,content,message_type,media_attachments from messages where id=current_setting('peefit.forward_original')::uuid;
  raise exception 'Source-thread media reused in destination';
 exception when raise_exception then if sqlerrm='Source-thread media reused in destination' then raise;end if;end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.forward_b'),true);
do $$ begin
 if not exists(select 1 from messages where id=current_setting('peefit.forward_copy')::uuid and jsonb_array_length(media_attachments)=3 and content='one caption')then raise exception 'Recipient album unavailable';end if;
 if exists(select 1 from messages where thread_id=current_setting('peefit.forward_source')::uuid)then raise exception 'Destination recipient gained source history access';end if;
 if (select count(*) from storage.objects where bucket_id='message_media' and (storage.foldername(name))[2]=current_setting('peefit.forward_destination'))<>3 then raise exception 'Destination album cannot renew media';end if;
 if exists(select 1 from storage.objects where bucket_id='message_media' and (storage.foldername(name))[2]=current_setting('peefit.forward_source'))then raise exception 'Destination recipient gained source media access';end if;
 if not exists(select 1 from message_threads where id=current_setting('peefit.forward_destination')::uuid)then raise exception 'Destination missing from recipient inbox';end if;
end $$;
select 'PASS: new authenticated private destination, atomic ordered three-photo album/one caption, destination media access, source media/history isolation, source-path reuse rejection; fixtures rolled back' result;
reset role;
rollback;
