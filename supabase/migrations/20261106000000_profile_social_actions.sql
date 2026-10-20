-- Preserve historical relationships; enforce participant identity and consent on all API writes.
create or replace function public.guard_friend_request() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if current_setting('role',true) <> 'authenticated' then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(new.requester_id,new.recipient_id)::text||greatest(new.requester_id,new.recipient_id)::text,0));
 if tg_op='UPDATE' then
  if new.id<>old.id or new.requester_id<>old.requester_id or new.recipient_id<>old.recipient_id then raise insufficient_privilege; end if;
  if new.status=old.status then return new; end if;
  if not ((auth.uid()=old.recipient_id and old.status='pending' and new.status in('accepted','declined','blocked'))
    or(auth.uid()=old.requester_id and old.status='declined' and new.status='pending')) then raise insufficient_privilege; end if;
 else
  if auth.uid()<>new.requester_id or new.status<>'pending' then raise insufficient_privilege; end if;
 end if;
 if new.status='pending' and exists(select 1 from friend_requests f where f.id<>new.id and
  ((f.requester_id=new.requester_id and f.recipient_id=new.recipient_id)or(f.requester_id=new.recipient_id and f.recipient_id=new.requester_id)) and f.status in('pending','accepted','blocked')) then raise exception 'Relationship already exists' using errcode='23505'; end if;
 return new;
end $$;
drop trigger if exists guard_friend_request on public.friend_requests;
create trigger guard_friend_request before insert or update on public.friend_requests for each row execute function public.guard_friend_request();

create or replace function public.get_peefit_social_state(target_id uuid,expected_user uuid) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare viewer uuid:=auth.uid(); linked record; r friend_requests%rowtype;
begin
 if viewer is null or viewer<>expected_user then raise insufficient_privilege; end if;
 select * into linked from get_linked_profile(target_id);
 if linked.access_status is distinct from 'available' then raise insufficient_privilege; end if;
 select * into r from friend_requests where (requester_id=viewer and recipient_id=target_id)or(requester_id=target_id and recipient_id=viewer)
 order by case status when 'blocked' then 0 when 'accepted' then 1 when 'pending' then 2 else 3 end, (recipient_id=viewer) desc,created_at desc limit 1;
 if r.status='blocked' then raise insufficient_privilege; end if;
 return jsonb_build_object('following',exists(select 1 from social_follows where follower_id=viewer and following_id=target_id and status='following'),
 'followerCount',linked.follower_count,'friendRequestId',r.id,'friendStatus',case when r.status='accepted' then 'accepted' when r.status='pending' and r.recipient_id=viewer then 'pending_received' when r.status='pending' then 'pending_sent' when r.status='declined' then 'declined' else 'none' end);
end $$;

create or replace function public.set_peefit_follow(target_id uuid,expected_user uuid,desired boolean) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform get_peefit_social_state(target_id,expected_user);
 if auth.uid()=target_id or desired is null then raise insufficient_privilege; end if;
 if desired then insert into social_follows(follower_id,following_id,status)values(auth.uid(),target_id,'following')on conflict(follower_id,following_id)do update set status='following',updated_at=now();
 else delete from social_follows where follower_id=auth.uid() and following_id=target_id and status='following'; end if;
end $$;

create or replace function public.request_peefit_friend(target_id uuid,expected_user uuid) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare state jsonb;
begin
 if auth.uid() is null or auth.uid()<>expected_user or auth.uid()=target_id then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(expected_user,target_id)::text||greatest(expected_user,target_id)::text,0));
 state:=get_peefit_social_state(target_id,expected_user);
 if state->>'friendStatus' in('accepted','pending_sent','pending_received')then return state;end if;
 insert into friend_requests(requester_id,recipient_id,status)values(expected_user,target_id,'pending')
 on conflict(requester_id,recipient_id)do update set status='pending',updated_at=now();
 return get_peefit_social_state(target_id,expected_user);
end $$;

create or replace function public.respond_peefit_friend(request_id uuid,expected_user uuid,decision text) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare r friend_requests%rowtype;
begin
 if auth.uid() is null or auth.uid()<>expected_user or decision not in('accepted','declined')or decision is null then raise insufficient_privilege; end if;
 select * into r from friend_requests where id=request_id;
 if r.id is null or r.recipient_id<>expected_user then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(r.requester_id,r.recipient_id)::text||greatest(r.requester_id,r.recipient_id)::text,0));
 select * into r from friend_requests where id=request_id for update;
 perform get_peefit_social_state(r.requester_id,expected_user);
 if r.status=decision then return get_peefit_social_state(r.requester_id,expected_user);end if;
 if r.status<>'pending' then raise insufficient_privilege;end if;
 update friend_requests set status=decision,updated_at=now()where id=request_id;
 return get_peefit_social_state(r.requester_id,expected_user);
end $$;

revoke all on function public.get_peefit_social_state(uuid,uuid),public.set_peefit_follow(uuid,uuid,boolean),public.request_peefit_friend(uuid,uuid),public.respond_peefit_friend(uuid,uuid,text) from public,anon;
grant execute on function public.get_peefit_social_state(uuid,uuid),public.set_peefit_follow(uuid,uuid,boolean),public.request_peefit_friend(uuid,uuid),public.respond_peefit_friend(uuid,uuid,text) to authenticated;

-- These tables were absent from the deployed publication; participant RLS still controls delivery.
do $$begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='friend_requests')then alter publication supabase_realtime add table public.friend_requests;end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_follows')then alter publication supabase_realtime add table public.social_follows;end if;
end $$;
drop trigger if exists friend_request_renewed_notification on public.friend_requests;
create trigger friend_request_renewed_notification after update on public.friend_requests for each row when(old.status='declined' and new.status='pending')execute function public.notify_friend_request();
