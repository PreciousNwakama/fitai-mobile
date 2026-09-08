revoke execute on function public.rls_auto_enable() from anon;
revoke execute on function public.rls_auto_enable() from authenticated;
revoke execute on function public.rls_auto_enable() from public;

create index if not exists food_logs_user_id_logged_at_idx on public.food_logs(user_id, logged_at desc);
create index if not exists workouts_user_id_completed_at_idx on public.workouts(user_id, completed_at desc);
create index if not exists body_reports_user_id_created_at_idx on public.body_reports(user_id, created_at desc);
create index if not exists calendar_events_user_id_starts_at_idx on public.calendar_events(user_id, starts_at);
create index if not exists chat_history_user_id_created_at_idx on public.chat_history(user_id, created_at);

drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can manage own food logs" on public.food_logs;
drop policy if exists "Users can manage own workouts" on public.workouts;
drop policy if exists "Users can manage own body reports" on public.body_reports;
drop policy if exists "Users can manage own calendar events" on public.calendar_events;
drop policy if exists "Users can manage own chat history" on public.chat_history;

create policy "Users can read own profile" on public.profiles
  for select using ((select auth.uid()) = id);
create policy "Users can insert own profile" on public.profiles
  for insert with check ((select auth.uid()) = id);
create policy "Users can update own profile" on public.profiles
  for update using ((select auth.uid()) = id);

create policy "Users can manage own food logs" on public.food_logs
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own workouts" on public.workouts
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own body reports" on public.body_reports
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own calendar events" on public.calendar_events
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can manage own chat history" on public.chat_history
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
;
