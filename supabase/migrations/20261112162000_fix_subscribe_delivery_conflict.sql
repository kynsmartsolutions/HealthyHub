-- Fix ambiguous ON CONFLICT target inside subscribe_to_plan().
-- The function's OUT column subscription_id shadowed the table column.

alter table public.subscription_deliveries
  drop constraint if exists subscription_deliveries_day_seq_key;
alter table public.subscription_deliveries
  drop constraint if exists subscription_deliveries_subscription_id_scheduled_date_deli_key;
alter table public.subscription_deliveries
  add constraint subscription_deliveries_day_seq_key
  unique (subscription_id, scheduled_date, delivery_sequence);

create or replace function public.subscribe_to_plan(
  p_plan_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_delivery_address text,
  p_delivery_slot text default null,
  p_start_date date default null,
  p_quantity integer default 1,
  p_customization jsonb default '{}'::jsonb
)
returns table (subscription_id uuid, subscription_number text)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_plan public.subscription_plans%rowtype;
  v_shop public.shops%rowtype;
  v_sub public.customer_subscriptions%rowtype;
  v_active_count integer;
  v_start date;
  v_end date;
  v_total integer;
  v_number text;
  v_day integer;
  v_seq integer;
begin
  if coalesce(btrim(p_customer_name), '') = '' then
    raise exception 'Customer name is required';
  end if;
  if coalesce(btrim(p_customer_phone), '') = '' then
    raise exception 'Customer phone is required';
  end if;
  if coalesce(btrim(p_delivery_address), '') = '' then
    raise exception 'Delivery address is required';
  end if;

  select * into v_plan from public.subscription_plans where id = p_plan_id and is_active = true;
  if not found then
    raise exception 'This subscription plan is not available';
  end if;

  select * into v_shop from public.shops where id = v_plan.shop_id;
  if not found or v_shop.status <> 'approved'::shop_status then
    raise exception 'This shop is not accepting subscriptions yet';
  end if;

  if v_plan.max_subscribers is not null then
    select count(*) into v_active_count
    from public.customer_subscriptions
    where plan_id = v_plan.id and status in ('active', 'paused');
    if v_active_count >= v_plan.max_subscribers then
      raise exception 'This plan has reached its subscriber limit';
    end if;
  end if;

  v_start := coalesce(p_start_date, current_date + 1);
  if v_start < current_date then
    raise exception 'Subscription start date cannot be in the past';
  end if;
  v_end := v_start + v_plan.duration_days - 1;
  v_total := v_plan.duration_days * v_plan.deliveries_per_day;
  v_number := 'SUB-' || to_char(now(), 'YYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.customer_subscriptions (
    subscription_number, shop_id, plan_id, customer_id, customer_name, customer_phone,
    delivery_address, delivery_slot, plan_name, plan_price, quantity, start_date, end_date,
    status, payment_status, remaining_deliveries, next_delivery_date, customization
  ) values (
    v_number, v_plan.shop_id, v_plan.id, auth.uid(), btrim(p_customer_name), btrim(p_customer_phone),
    btrim(p_delivery_address), coalesce(nullif(btrim(p_delivery_slot), ''), v_plan.delivery_slots[1]),
    v_plan.name, v_plan.price, greatest(1, coalesce(p_quantity, 1)), v_start, v_end,
    'active', 'pending', v_total, v_start, coalesce(p_customization, '{}'::jsonb)
  ) returning * into v_sub;

  for v_day in 0 .. (v_plan.duration_days - 1) loop
    for v_seq in 1 .. v_plan.deliveries_per_day loop
      insert into public.subscription_deliveries (
        subscription_id, shop_id, customer_id, scheduled_date, delivery_sequence,
        delivery_slot, delivery_address, items, status
      ) values (
        v_sub.id, v_sub.shop_id, v_sub.customer_id, v_start + v_day, v_seq,
        v_sub.delivery_slot, v_sub.delivery_address, v_plan.products, 'scheduled'
      ) on conflict on constraint subscription_deliveries_day_seq_key do nothing;
    end loop;
  end loop;

  insert into public.subscription_payments (
    subscription_id, shop_id, customer_id, amount, status, payment_method
  ) values (
    v_sub.id, v_sub.shop_id, v_sub.customer_id, v_sub.plan_price * v_sub.quantity,
    'pending', 'pay_on_delivery'
  );

  insert into public.notifications (user_id, shop_id, type, title, message, audience)
  values (
    v_shop.owner_id, v_shop.id, 'subscription_new', 'New subscription',
    btrim(p_customer_name) || ' subscribed to ' || v_plan.name || '.', 'shop_owner'
  );

  return query select v_sub.id, v_sub.subscription_number;
end;
$function$;

grant execute on function public.subscribe_to_plan(uuid, text, text, text, text, date, integer, jsonb) to anon, authenticated;
