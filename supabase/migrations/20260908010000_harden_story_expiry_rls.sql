-- Story expiry must apply to owners as well as other viewers. The audience
-- SELECT policy is the only read path; ownership policies cover writes only.
drop policy if exists "Users manage own community stories" on public.community_stories;
drop policy if exists "Users create own community stories" on public.community_stories;
drop policy if exists "Users update own community stories" on public.community_stories;
drop policy if exists "Users delete own community stories" on public.community_stories;

create policy "Users create own community stories" on public.community_stories for insert
  with check (auth.uid() = user_id);
create policy "Users update own community stories" on public.community_stories for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users delete own community stories" on public.community_stories for delete
  using (auth.uid() = user_id);
