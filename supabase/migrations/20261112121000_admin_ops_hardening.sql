-- Harden admin operations functions: only signed-in users may call
-- privileged RPCs, and trigger helpers are not exposed at all.
-- Keep is_admin() callable by anon because public RLS policies reference it.

create or replace function public.haversine_km(
  p_lat1 numeric,
  p_lng1 numeric,
  p_lat2 numeric,
  p_lng2 numeric
)
returns numeric
language sql
immutable
set search_path = public
as $$
  select case
    when p_lat1 is null or p_lng1 is null or p_lat2 is null or p_lng2 is null then null
    else round(
      (
        2 * 6371 * asin(
          sqrt(
            power(sin(radians((p_lat2 - p_lat1)::double precision) / 2), 2)
            + cos(radians(p_lat1::double precision))
              * cos(radians(p_lat2::double precision))
              * power(sin(radians((p_lng2 - p_lng1)::double precision) / 2), 2)
          )
        )
      )::numeric,
      2
    )
  end;
$$;

revoke all on function public.admin_has_permission(text) from public, anon;
revoke all on function public.admin_role_of() from public, anon;
revoke all on function public.admin_refund_limit() from public, anon;
revoke all on function public.decrement_product_stock(uuid, integer, text) from public, anon;
revoke all on function public.set_product_emergency_out_of_stock(uuid, boolean, text) from public, anon;
revoke all on function public.nearest_available_partners(uuid, integer, numeric) from public, anon;
revoke all on function public.admin_post_order_ledger(uuid) from public, anon;
revoke all on function public.approve_refund(uuid, text) from public, anon;
revoke all on function public.release_payout(uuid, boolean) from public, anon;
revoke all on function public.admin_set_role(uuid, text, jsonb) from public, anon;

revoke all on function public.auto_dispatch_on_preparing() from public, anon, authenticated;
revoke all on function public.set_order_geo_flags() from public, anon, authenticated;
revoke all on function public.refunds_refresh_payout_hold() from public, anon, authenticated;
revoke all on function public.sync_complaint_to_support_ticket() from public, anon, authenticated;
revoke all on function public.guard_profile_role() from public, anon, authenticated;
revoke all on function public.post_order_ledger_on_completion() from public, anon, authenticated;

grant execute on function public.admin_has_permission(text) to authenticated, service_role;
grant execute on function public.admin_role_of() to authenticated, service_role;
grant execute on function public.admin_refund_limit() to authenticated, service_role;
grant execute on function public.decrement_product_stock(uuid, integer, text) to authenticated, service_role;
grant execute on function public.set_product_emergency_out_of_stock(uuid, boolean, text) to authenticated, service_role;
grant execute on function public.nearest_available_partners(uuid, integer, numeric) to authenticated, service_role;
grant execute on function public.admin_post_order_ledger(uuid) to authenticated, service_role;
grant execute on function public.approve_refund(uuid, text) to authenticated, service_role;
grant execute on function public.release_payout(uuid, boolean) to authenticated, service_role;
grant execute on function public.admin_set_role(uuid, text, jsonb) to authenticated, service_role;

grant execute on function public.haversine_km(numeric, numeric, numeric, numeric) to anon, authenticated, service_role;
