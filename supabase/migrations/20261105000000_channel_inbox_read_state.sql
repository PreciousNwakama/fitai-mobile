create sequence public.channel_read_order;
revoke all on sequence public.channel_read_order from public,anon,authenticated;
-- Populate old rows without UPDATE triggers or replaying post notifications.
alter table public.channel_posts add column read_order bigint not null default nextval('public.channel_read_order');
alter table public.channel_posts alter column read_order drop default;
create index channel_posts_read_order on public.channel_posts(channel_id,read_order);
create or replace function public.order_channel_publication() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if tg_op='UPDATE' then new.read_order:=old.read_order;return new;end if;
 -- Serialize publication and read capture on the same channel row. A waiting
 -- insertion receives its order only after a bulk read releases that row.
 perform 1 from channels where id=new.channel_id for update;
 new.read_order:=nextval('public.channel_read_order');return new;
end $$;
create trigger order_channel_publication before insert or update of read_order on public.channel_posts
for each row execute function public.order_channel_publication();

create table public.channel_read_state(
 user_id uuid not null references auth.users(id) on delete cascade,
 channel_id text not null references public.channels(id) on delete cascade,
 read_through bigint not null default 0 check(read_through>=0),
 primary key(user_id,channel_id)
);
alter table public.channel_read_state enable row level security;
revoke all on public.channel_read_state from anon,authenticated;
grant select on public.channel_read_state to authenticated;
create policy "Read own channel read state" on public.channel_read_state for select to authenticated
using(user_id=auth.uid() and is_channel_member(channel_id) and can_read_channel(channel_id));
create table public.channel_read_operations(user_id uuid not null references auth.users(id) on delete cascade,request_id uuid not null,result jsonb not null,created_at timestamptz not null default now(),primary key(user_id,request_id));
alter table public.channel_read_operations enable row level security;
revoke all on public.channel_read_operations from anon,authenticated;
grant select on public.channel_read_operations to authenticated;
create policy "Read own channel read operations" on public.channel_read_operations for select to authenticated using(user_id=auth.uid());

create or replace function public.channel_unread_total() returns bigint
language sql stable security definer set search_path=public as $$
 select count(*) from channel_posts p join channels c on c.id=p.channel_id
 left join channel_read_state r on r.channel_id=c.id and r.user_id=auth.uid()
 where auth.uid() is not null and is_channel_member(c.id) and can_read_channel(c.id)
 and p.read_order>coalesce(r.read_through,0)
$$;
create or replace function public.channel_read_boundary(target text) returns text
language plpgsql stable security definer set search_path=public as $$
begin
 if auth.uid() is null or not is_channel_member(target) or not can_read_channel(target) then raise exception 'Member required' using errcode='42501';end if;
 return (select coalesce(max(read_order),0)::text from channel_posts where channel_id=target);
end $$;
create or replace function public.channel_inbox_page(before_time timestamptz default null,before_id text default null) returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Session required' using errcode='42501';end if;
 return (with page as(select c.id,c.title,c.category,c.avatar_image as avatar,c.created_at,
 (select count(*) from channel_posts p where p.channel_id=c.id and p.read_order>coalesce(r.read_through,0)) as unread
 from channels c left join channel_read_state r on r.channel_id=c.id and r.user_id=auth.uid()
 where is_channel_member(c.id) and can_read_channel(c.id)
 and (before_time is null or (c.created_at,c.id)<(before_time,before_id))
 order by c.created_at desc,c.id desc limit 31)
 select coalesce(jsonb_agg(to_jsonb(page) order by created_at desc,id desc),'[]'::jsonb) from page);
end $$;
create or replace function public.mark_channels_read(targets text[] default null,all_channels boolean default false,excluded_ids text[] default '{}',observed_boundary bigint default null,request_id uuid default gen_random_uuid()) returns jsonb
language plpgsql security definer set search_path=public as $$
declare person uuid:=auth.uid();ids text[];target text;boundary bigint;failed text[];response jsonb;
begin
 if person is null then raise exception 'Session required' using errcode='42501';end if;
 if coalesce(cardinality(targets),0)>1000 or coalesce(cardinality(excluded_ids),0)>1000 or observed_boundary<0 or request_id is null then raise exception 'Invalid selection' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(person::text||request_id::text,0));
 select o.result into response from channel_read_operations o where o.user_id=person and o.request_id=mark_channels_read.request_id;
 if found then return response;end if;
 -- Sorted locks avoid lock-order inversion between bulk operations.
 select coalesce(array_agg(x.id),'{}') into ids from (
 select c.id from channels c where is_channel_member(c.id) and can_read_channel(c.id)
 and (all_channels or c.id=any(coalesce(targets,'{}'))) and not(c.id=any(coalesce(excluded_ids,'{}')))
 order by c.id for update)x;
 boundary:=nextval('public.channel_read_order');
 if observed_boundary is not null then boundary:=least(boundary,observed_boundary);end if;
 foreach target in array ids loop
  insert into channel_read_state(user_id,channel_id,read_through) values(person,target,boundary)
  on conflict(user_id,channel_id) do update set read_through=greatest(channel_read_state.read_through,excluded.read_through);
 end loop;
 select coalesce(array_agg(distinct x),'{}') into failed from unnest(case when all_channels then '{}'::text[] else coalesce(targets,'{}') end)x where not(x=any(ids));
 response:=jsonb_build_object('done',ids,'failed',failed,'boundary',boundary::text);
 insert into channel_read_operations(user_id,request_id,result) values(person,request_id,response);
 delete from channel_read_operations o where o.user_id=person and o.created_at<now()-interval '30 days';
 return response;
end $$;
revoke all on function channel_unread_total(),channel_read_boundary(text),channel_inbox_page(timestamptz,text),mark_channels_read(text[],boolean,text[],bigint,uuid) from public;
grant execute on function channel_unread_total(),channel_read_boundary(text),channel_inbox_page(timestamptz,text),mark_channels_read(text[],boolean,text[],bigint,uuid) to authenticated;
do $$begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='channel_read_state') then
  alter publication supabase_realtime add table public.channel_read_state;
 end if;
end $$;
