-- Guest-friendly subscription access.
-- The customer storefront has no login; subscriptions are created with
-- auth.uid() = null and later retrieved or managed by the customer using the
-- subscription number plus the phone number used at checkout. This mirrors
-- the existing public order-tracking model.

grant execute on function public.subscribe_to_plan(uuid, text, text, text, text, date, integer, jsonb) to anon;

create or replace function public.get_customer_subscriptions(
  p_phone text,
  p_subscription_numbers text[]
)
returns setof public.customer_subscriptions
language sql
security definer
set search_path to 'public'
as $function$
  select *
  from public.customer_subscriptions
  where customer_phone = btrim(p_phone)
    and subscription_number = any(p_subscription_numbers)
  order by created_at desc;
$function$;

create or replace function public.set_customer_subscription_status(
  p_subscription_number text,
  p_phone text,
  p_status text
)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_updated integer;
begin
  if p_status not in ('active', 'paused', 'cancelled') then
    raise exception 'Invalid subscription status';
  end if;
  if coalesce(btrim(p_phone), '') = '' or coalesce(btrim(p_subscription_number), '') = '' then
    raise exception 'Subscription number and phone are required';
  end if;

  update public.customer_subscriptions
  set status = p_status,
      paused_at = case when p_status = 'paused' then now() else null end
  where subscription_number = btrim(p_subscription_number)
    and customer_phone = btrim(p_phone);

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$function$;

revoke all on function public.get_customer_subscriptions(text, text[]) from public;
revoke all on function public.set_customer_subscription_status(text, text, text) from public;
revoke all on function public.renew_customer_subscription(uuid, date) from public, anon;
grant execute on function public.get_customer_subscriptions(text, text[]) to anon, authenticated;
grant execute on function public.set_customer_subscription_status(text, text, text) to anon, authenticated;
grant execute on function public.renew_customer_subscription(uuid, date) to authenticated;
