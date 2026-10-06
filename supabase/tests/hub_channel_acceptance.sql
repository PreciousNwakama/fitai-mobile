-- Uses one existing account only inside a rolled-back transaction; no test content persists.
begin;
do $$ begin
  perform set_config('request.jwt.claim.sub',(select id::text from public.profiles order by id limit 1),true);
  perform set_config('test.other_user',(select id::text from public.profiles order by id offset 1 limit 1),true);
end $$;
set local role authenticated;
insert into public.channels(id,owner_id,title,handle,description,visibility)
values ('acceptance-channel',auth.uid(),'Acceptance test','@acceptance_channel_rollback','Test rolled back','private');
insert into public.channel_members(channel_id,user_id) values ('acceptance-channel',auth.uid());
insert into public.channel_posts(id,channel_id,author_id,content)
values ('acceptance-post','acceptance-channel',auth.uid(),'Test rolled back');
do $$ begin
  if not exists(select 1 from public.channels where id='acceptance-channel') then raise exception 'Created channel cannot be read'; end if;
  if not exists(select 1 from public.channel_posts where id='acceptance-post') then raise exception 'Published channel post cannot be read'; end if;
end $$;
do $$ begin
  if coalesce(current_setting('test.other_user',true),'') <> '' then
    perform set_config('request.jwt.claim.sub',current_setting('test.other_user'),true);
    if exists(select 1 from public.channels where id='acceptance-channel') then raise exception 'Private channel leaked to non-member'; end if;
    if exists(select 1 from public.channel_posts where id='acceptance-post') then raise exception 'Private channel post leaked to non-member'; end if;
    begin
      insert into public.channel_posts(id,channel_id,author_id,content) values ('unauthorized-post','acceptance-channel',auth.uid(),'Must be rejected');
      raise exception 'Non-owner was allowed to publish';
    exception when insufficient_privilege then null;
    end;
  end if;
end $$;
rollback;
