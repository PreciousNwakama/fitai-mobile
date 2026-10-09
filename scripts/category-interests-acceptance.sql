begin;
do $$ declare owner uuid; viewer uuid; begin
 select id into owner from auth.users order by created_at limit 1;
 select id into viewer from auth.users where id<>owner order by created_at limit 1;
 if viewer is null then raise exception 'Two accounts required'; end if;
 perform set_config('peefit.interest_owner',owner::text,true);
 perform set_config('peefit.interest_viewer',viewer::text,true);
 perform set_config('request.jwt.claim.sub',owner::text,true);
end $$;
set local role authenticated;
do $$ declare first uuid; second uuid; third uuid; begin
 first:=publish_community_post(jsonb_build_object('content','interest acceptance','category','nutrition','post_type','general','audience_scope','everyone','location',null));
 second:=publish_community_post(jsonb_build_object('content','negative acceptance','category','nutrition','post_type','general','audience_scope','everyone','location',null));
 third:=publish_community_post(jsonb_build_object('content','unrelated acceptance','category','recipes','post_type','general','audience_scope','everyone','location',null));
 perform set_config('peefit.interest_first',first::text,true);perform set_config('peefit.interest_second',second::text,true);perform set_config('peefit.interest_third',third::text,true);
 insert into community_post_feedback(user_id,post_id,author_id,category,signal) values
 (auth.uid(),first,auth.uid(),'general','interested'),(auth.uid(),second,auth.uid(),'general','not_interested'),(auth.uid(),third,auth.uid(),'general','interested');
 if not exists(select 1 from community_post_feedback where post_id=first and category='nutrition') then raise exception 'Actual category not derived'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.interest_viewer'),true);
do $$ begin
 insert into community_post_feedback(user_id,post_id,author_id,category,signal) values(auth.uid(),current_setting('peefit.interest_first')::uuid,auth.uid(),'general','interested');
 if not exists(select 1 from community_post_feedback where post_id=current_setting('peefit.interest_first')::uuid and author_id=current_setting('peefit.interest_owner')::uuid and category='nutrition') then raise exception 'Author/category not authoritative'; end if;
 if exists(select 1 from community_post_feedback where user_id=current_setting('peefit.interest_owner')::uuid) then raise exception 'Other account feedback visible'; end if;
 delete from community_post_feedback where user_id=current_setting('peefit.interest_owner')::uuid;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.interest_owner'),true);
do $$ begin
 if (select count(*) from community_post_feedback where post_id in(current_setting('peefit.interest_first')::uuid,current_setting('peefit.interest_second')::uuid,current_setting('peefit.interest_third')::uuid))<>3 then raise exception 'Other account deleted feedback'; end if;
 delete from community_post_feedback where user_id=auth.uid() and category='nutrition' and signal='interested';
 if not exists(select 1 from community_post_feedback where post_id=current_setting('peefit.interest_second')::uuid and signal='not_interested') then raise exception 'Negative feedback lost'; end if;
 if not exists(select 1 from community_post_feedback where post_id=current_setting('peefit.interest_third')::uuid and signal='interested') then raise exception 'Other category lost'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.interest_viewer'),true);
do $$ begin
 if not exists(select 1 from community_post_feedback where post_id=current_setting('peefit.interest_first')::uuid and signal='interested') then raise exception 'Other account interest lost'; end if;
end $$;
select 'PASS: deployed trigger derives actual post category/author; RLS isolates read/delete; category removal preserves negative feedback, other categories and other account interests; fixtures rolled back' result;
reset role;
rollback;
