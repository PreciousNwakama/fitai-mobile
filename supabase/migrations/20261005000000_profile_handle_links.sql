create or replace function public.resolve_profile_handle(profile_handle text)
returns uuid
language sql
security definer
stable
set search_path = public
as $$
  select p.id
  from public.profiles p
  where lower(trim(leading '@' from p.handle)) = lower(trim(leading '@' from profile_handle))
  limit 1;
$$;

revoke all on function public.resolve_profile_handle(text) from public;
grant execute on function public.resolve_profile_handle(text) to anon, authenticated;
