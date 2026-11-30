create extension if not exists pgcrypto;

alter table public.orders
  add column if not exists status public.order_status generated always as (order_status) stored;

create index if not exists idx_orders_ready_for_pickup_dispatch
  on public.orders (order_status, delivery_boy_id, created_at desc);

create or replace function public.is_approved_delivery_partner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.delivery_profiles
    where user_id = auth.uid()
      and is_approved = true
  );
$$;

drop policy if exists "delivery_partners_view_ready_for_pickup_orders" on public.orders;
create policy "delivery_partners_view_ready_for_pickup_orders"
  on public.orders for select
  to authenticated
  using (
    public.is_approved_delivery_partner()
    and order_status = 'ready_for_pickup'
    and delivery_boy_id is null
  );

create or replace function public.set_rider_duty(
  p_is_online boolean,
  p_lat double precision default null,
  p_lng double precision default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.delivery_profiles%rowtype;
  v_active_count integer;
begin
  if auth.uid() is null then
    return jsonb_build_object('success', false, 'error', 'Sign in required.');
  end if;

  select * into v_profile
  from public.delivery_profiles
  where user_id = auth.uid()
  for update;

  if not found then
    return jsonb_build_object('success', false, 'error', 'Delivery partner profile not found.');
  end if;

  if not v_profile.is_approved then
    return jsonb_build_object('success', false, 'error', 'Delivery partner account is not approved.');
  end if;

  if not p_is_online then
    select count(*) into v_active_count
    from public.delivery_assignments
    where delivery_boy_id = auth.uid()
      and status::text not in ('delivered', 'failed');
    if v_active_count > 0 then
      return jsonb_build_object('success', false, 'error', 'Finish active deliveries before going offline.');
    end if;
  end if;

  perform set_config('app.delivery_profile_sync', 'on', true);

  update public.delivery_profiles
  set
    is_online = p_is_online,
    status = (case when p_is_online then v_profile.status else 'offline' end)::public.delivery_status,
    current_latitude = coalesce(p_lat, current_latitude),
    current_longitude = coalesce(p_lng, current_longitude),
    last_location_at = case when p_lat is not null and p_lng is not null then now() else last_location_at end,
    last_ping_at = now(),
    updated_at = now()
  where id = v_profile.id;

  perform set_config('app.delivery_profile_sync', 'off', true);

  return jsonb_build_object('success', true, 'is_online', p_is_online);
end;
$$;

create or replace function public.update_rider_location(
  p_lat double precision,
  p_lng double precision
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.delivery_profiles%rowtype;
begin
  if auth.uid() is null then
    return jsonb_build_object('success', false, 'error', 'Sign in required.');
  end if;

  select * into v_profile
  from public.delivery_profiles
  where user_id = auth.uid();

  if not found then
    return jsonb_build_object('success', false, 'error', 'Delivery partner profile not found.');
  end if;

  perform set_config('app.delivery_profile_sync', 'on', true);

  update public.delivery_profiles
  set
    current_latitude = p_lat,
    current_longitude = p_lng,
    last_location_at = now(),
    last_ping_at = now(),
    updated_at = now()
  where id = v_profile.id;

  insert into public.delivery_locations (delivery_boy_id, latitude, longitude, recorded_at)
  values (auth.uid(), p_lat, p_lng, now());

  perform set_config('app.delivery_profile_sync', 'off', true);

  return jsonb_build_object('success', true);
end;
$$;

create or replace function public.claim_ready_order_for_rider(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.delivery_profiles%rowtype;
  v_order public.orders%rowtype;
  v_active_count integer;
  v_dispatch_order_id uuid;
  v_delivery_otp text;
  v_payout numeric(10, 2);
begin
  if auth.uid() is null then
    return jsonb_build_object('success', false, 'error', 'Sign in required.');
  end if;

  select * into v_profile
  from public.delivery_profiles
  where user_id = auth.uid()
  for update;

  if not found then
    return jsonb_build_object('success', false, 'error', 'Delivery partner profile not found.');
  end if;

  if not v_profile.is_approved then
    return jsonb_build_object('success', false, 'error', 'Delivery partner account is not approved.');
  end if;

  if not v_profile.is_online then
    return jsonb_build_object('success', false, 'error', 'Go online before accepting orders.');
  end if;

  select count(*) into v_active_count
  from public.delivery_assignments
  where delivery_boy_id = auth.uid()
    and status::text not in ('delivered', 'failed');

  if v_active_count >= 2 then
    return jsonb_build_object('success', false, 'error', 'You already have 2 active deliveries.');
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    return jsonb_build_object('success', false, 'error', 'Order not found.');
  end if;

  if v_order.order_status <> 'ready_for_pickup' or v_order.delivery_boy_id is not null then
    return jsonb_build_object('success', false, 'error', 'This order is no longer available.');
  end if;

  if exists (
    select 1
    from public.delivery_assignments
    where order_id = p_order_id
      and status::text not in ('delivered', 'failed')
  ) then
    return jsonb_build_object('success', false, 'error', 'This order is no longer available.');
  end if;

  v_delivery_otp := nullif(btrim(v_order.delivery_otp), '');
  if v_delivery_otp is null then
    v_delivery_otp := lpad((floor(random() * 9000) + 1000)::text, 4, '0');
  end if;

  v_payout := case
    when coalesce(v_order.rider_payout_amount, 0) > 0 then v_order.rider_payout_amount
    else round(45 + coalesce(v_order.distance_km, 2.5) * 8, 2)
  end;

  perform set_config('app.delivery_sync', 'on', true);
  perform set_config('app.order_sync', 'on', true);
  perform set_config('app.delivery_profile_sync', 'on', true);

  update public.orders
  set
    delivery_boy_id = auth.uid(),
    delivery_otp = v_delivery_otp,
    rider_payout_amount = v_payout,
    dispatch_status = 'assigned',
    updated_at = now()
  where id = p_order_id;

  insert into public.delivery_assignments (
    order_id,
    delivery_boy_id,
    shop_id,
    status,
    delivery_otp,
    assigned_at,
    updated_at
  )
  values (
    p_order_id,
    auth.uid(),
    v_order.shop_id,
    'assigned',
    v_delivery_otp,
    now(),
    now()
  )
  returning id into v_dispatch_order_id;

  update public.delivery_profiles
  set
    current_orders_count = v_active_count + 1,
    status = 'busy'::public.delivery_status,
    updated_at = now()
  where id = v_profile.id;

  perform set_config('app.delivery_profile_sync', 'off', true);
  perform set_config('app.order_sync', 'off', true);
  perform set_config('app.delivery_sync', 'off', true);

  return jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'assignment_id', v_dispatch_order_id,
    'delivery_otp', v_delivery_otp,
    'rider_payout_amount', v_payout
  );
end;
$$;

revoke all on function public.is_approved_delivery_partner() from public, anon;
revoke all on function public.set_rider_duty(boolean, double precision, double precision) from public, anon;
revoke all on function public.update_rider_location(double precision, double precision) from public, anon;
revoke all on function public.claim_ready_order_for_rider(uuid) from public, anon;

grant execute on function public.is_approved_delivery_partner() to authenticated;
grant execute on function public.set_rider_duty(boolean, double precision, double precision) to authenticated;
grant execute on function public.update_rider_location(double precision, double precision) to authenticated;
grant execute on function public.claim_ready_order_for_rider(uuid) to authenticated;
