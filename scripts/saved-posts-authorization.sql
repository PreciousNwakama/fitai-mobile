begin;
do $$
declare a uuid; b uuid; p uuid:=gen_random_uuid();
begin
 select id into a from auth.users order by created_at limit 1;
 select id into b from auth.users where id<>a order by created_at limit 1;
 if a is null or b is null then raise exception 'Two fixture accounts required'; end if;
 insert into community_posts(id,user_id,content,audience_scope) values(p,a,'Saved authorization fixture','only_me');
 perform set_config('saved.a',a::text,true); perform set_config('saved.b',b::text,true); perform set_config('saved.p',p::text,true);
end $$;
set local role authenticated;
do $$
declare a uuid:=current_setting('saved.a')::uuid; b uuid:=current_setting('saved.b')::uuid; p uuid:=current_setting('saved.p')::uuid; n integer;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 insert into user_saves(user_id,content_type,content_id) values(a,'post',p::text) on conflict(user_id,content_type,content_id) do nothing;
 insert into user_saves(user_id,content_type,content_id) values(a,'post',p::text) on conflict(user_id,content_type,content_id) do nothing;
 select count(*) into n from user_saves where content_id=p::text; if n<>1 then raise exception 'Duplicate bookmark';end if;
 if not exists(select 1 from community_posts where id=p) then raise exception 'Owner cannot read own post';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if exists(select 1 from user_saves where user_id=a and content_id=p::text) then raise exception 'Cross-account bookmark read';end if;
 delete from user_saves where user_id=a and content_id=p::text; get diagnostics n=row_count; if n<>0 then raise exception 'Cross-account bookmark delete';end if;
 begin
  insert into user_saves(user_id,content_type,content_id) values(a,'post',b::text);
  raise exception 'Cross-account bookmark insert';
 exception when insufficient_privilege then null;end;
 if exists(select 1 from community_posts where id=p) then raise exception 'Restricted post leaked';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if not exists(select 1 from user_saves where content_id=p::text) then raise exception 'Bookmark lost';end if;
 delete from user_saves where content_id=p::text;
 if exists(select 1 from user_saves where content_id=p::text) then raise exception 'Own unsave failed';end if;
end $$;
rollback;
select 'PASS rolled-back saved-post authorization: private bookmarks, idempotent insert, owner unsave and restricted post visibility' as result;
