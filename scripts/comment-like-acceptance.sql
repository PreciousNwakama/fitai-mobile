begin;
do $$ declare owner uuid; viewer uuid; begin
  select id into owner from auth.users order by created_at limit 1;
  select id into viewer from auth.users where id<>owner order by created_at limit 1;
  if viewer is null then raise exception 'Two accounts required'; end if;
  perform set_config('peefit.like_owner',owner::text,true);
  perform set_config('peefit.like_viewer',viewer::text,true);
  perform set_config('request.jwt.claim.sub',owner::text,true);
end $$;
set local role authenticated;
do $$ declare post uuid; private_post uuid; first uuid:=gen_random_uuid(); second uuid:=gen_random_uuid(); hidden uuid:=gen_random_uuid(); begin
  post:=publish_community_post(jsonb_build_object('content','comment like acceptance','category','general','post_type','general','audience_scope','everyone','location',null));
  private_post:=publish_community_post(jsonb_build_object('content','hidden comment acceptance','category','general','post_type','general','audience_scope','only_me','location',null));
  insert into community_comments(id,post_id,user_id,content) values(first,post,auth.uid(),'first'),(second,post,auth.uid(),'second'),(hidden,private_post,auth.uid(),'hidden');
  perform set_config('peefit.like_first',first::text,true);perform set_config('peefit.like_second',second::text,true);perform set_config('peefit.like_hidden',hidden::text,true);
  insert into community_comment_likes(comment_id,user_id) values(second,auth.uid());
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.like_viewer'),true);
do $$ declare first uuid:=current_setting('peefit.like_first')::uuid; second uuid:=current_setting('peefit.like_second')::uuid; rejected boolean:=false; begin
  insert into community_comment_likes(comment_id,user_id) values(first,auth.uid()),(second,auth.uid()) on conflict(comment_id,user_id) do nothing;
  insert into community_comment_likes(comment_id,user_id) values(first,auth.uid()) on conflict(comment_id,user_id) do nothing;
  if (select count(*) from community_comment_likes where comment_id=first and user_id=auth.uid())<>1 then raise exception 'Idempotent like duplicated'; end if;
  delete from community_comment_likes where comment_id=first and user_id=auth.uid();
  if (select count(*) from community_comment_likes where comment_id=second)<>2 then raise exception 'Unlike affected another comment or viewer'; end if;
  delete from community_comment_likes where comment_id=second and user_id=current_setting('peefit.like_owner')::uuid;
  if (select count(*) from community_comment_likes where comment_id=second)<>2 then raise exception 'Other viewer like deleted'; end if;
  begin
    insert into community_comment_likes(comment_id,user_id) values(current_setting('peefit.like_hidden')::uuid,auth.uid());
  exception when insufficient_privilege then rejected:=true; end;
  if not rejected then raise exception 'Hidden comment was liked'; end if;
  rejected:=false;
  begin
    insert into community_comment_likes(comment_id,user_id) values(first,current_setting('peefit.like_owner')::uuid);
  exception when insufficient_privilege then rejected:=true; end;
  if not rejected then raise exception 'Viewer impersonated another liker'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.like_owner'),true);
do $$ begin
  delete from community_comments where id=current_setting('peefit.like_second')::uuid;
  if exists(select 1 from community_comment_likes where comment_id=current_setting('peefit.like_second')::uuid) then raise exception 'Deleted comment likes survived cascade'; end if;
end $$;
select 'PASS deployed comment-like idempotence, independent targets, viewer-only deletion, audience rejection, identity enforcement and comment deletion cascade; fixtures rolled back' result;
reset role;
rollback;
