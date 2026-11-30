-- RLS policies on public.products call these helpers. Without EXECUTE for the
-- API roles, PostgREST rejects even public product reads with 42501.
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.owns_shop(uuid) to anon, authenticated;
