create or replace function public.create_public_order(p_order jsonb, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_shop_id uuid := nullif(p_order->>'shop_id', '')::uuid;
  v_customer_id uuid := auth.uid();
  v_phone text := btrim(coalesce(p_order->>'customer_phone', ''));
  v_total numeric := round(coalesce((p_order->>'total_amount')::numeric, 0), 2);
  v_items_total numeric := round(coalesce((p_order->>'items_total')::numeric, 0), 2);
  v_delivery numeric := round(coalesce((p_order->>'delivery_fee')::numeric, 0), 2);
  v_tax numeric := round(coalesce((p_order->>'tax_amount')::numeric, 0), 2);
  v_discount numeric := round(coalesce((p_order->>'discount_amount')::numeric, 0), 2);
  v_items_sum numeric;
  v_otp text := lpad(floor(random() * 9000 + 1000)::text, 4, '0');
begin
  if v_phone = '' or length(regexp_replace(v_phone, '\D', '', 'g')) < 6 then
    raise exception 'A valid customer phone number is required.' using errcode = '22023';
  end if;

  if coalesce(btrim(p_order->>'order_number'), '') = '' then
    raise exception 'An order number is required.' using errcode = '22023';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'At least one order item is required.' using errcode = '22023';
  end if;

  if v_shop_id is not null and not exists (
    select 1 from public.shops where id = v_shop_id and status = 'approved'
  ) then
    raise exception 'The selected kitchen is not accepting orders.' using errcode = '22023';
  end if;

  select coalesce(sum(
    greatest(coalesce((item->>'price')::numeric, 0), 0) *
    greatest(coalesce((item->>'quantity')::integer, 1), 1)
  ), 0)
  into v_items_sum
  from jsonb_array_elements(p_items) as item;

  v_items_sum := round(v_items_sum, 2);

  if v_items_sum <= 0 or v_items_total <= 0 then
    raise exception 'Order value must be greater than zero.' using errcode = '22023';
  end if;

  if abs(v_items_total - v_items_sum) > 0.01 then
    raise exception 'Order items total does not match the item list.' using errcode = '22023';
  end if;

  if v_delivery < 0 or v_tax < 0 or v_discount < 0 then
    raise exception 'Order charges cannot be negative.' using errcode = '22023';
  end if;

  if v_discount > v_items_total then
    raise exception 'Discount cannot exceed the item total.' using errcode = '22023';
  end if;

  if v_total < 0 or abs(v_total - round(v_items_total + v_delivery + v_tax - v_discount, 2)) > 0.01 then
    raise exception 'Order total does not match its charges.' using errcode = '22023';
  end if;

  if v_customer_id is not null and not exists (
    select 1 from public.profiles where id = v_customer_id
  ) then
    v_customer_id := null;
  end if;

  insert into public.orders (
    order_number,
    shop_id,
    customer_id,
    customer_name,
    customer_phone,
    delivery_address,
    locality,
    pincode,
    landmark,
    total_amount,
    items_total,
    delivery_fee,
    tax_amount,
    discount_amount,
    gross_amount,
    promo_code,
    payment_method,
    payment_method_label,
    payment_status,
    payment_reference,
    payment_is_demo,
    order_status,
    delivery_notes,
    delivery_date,
    delivery_slot,
    delivery_mode,
    delivery_schedule,
    estimated_delivery,
    delivery_latitude,
    delivery_longitude,
    delivery_otp
  ) values (
    btrim(p_order->>'order_number'),
    v_shop_id,
    v_customer_id,
    coalesce(nullif(btrim(p_order->>'customer_name'), ''), 'Guest'),
    v_phone,
    coalesce(nullif(btrim(p_order->>'delivery_address'), ''), 'Address not provided'),
    coalesce(nullif(btrim(p_order->>'locality'), ''), 'Bengaluru'),
    coalesce(nullif(btrim(p_order->>'pincode'), ''), '000000'),
    nullif(btrim(p_order->>'landmark'), ''),
    v_total,
    v_items_total,
    v_delivery,
    v_tax,
    v_discount,
    v_total,
    nullif(p_order->>'promo_code', ''),
    coalesce(nullif(p_order->>'payment_method', ''), 'cod'),
    nullif(p_order->>'payment_method_label', ''),
    coalesce(nullif(p_order->>'payment_status', ''), 'pending'),
    nullif(p_order->>'payment_reference', ''),
    coalesce((p_order->>'payment_is_demo')::boolean, false),
    'placed'::public.order_status,
    nullif(p_order->>'delivery_notes', ''),
    nullif(p_order->>'delivery_date', ''),
    nullif(p_order->>'delivery_slot', ''),
    nullif(p_order->>'delivery_mode', ''),
    coalesce(p_order->'delivery_schedule', '[]'::jsonb),
    nullif(p_order->>'estimated_delivery', ''),
    (p_order->>'delivery_latitude')::numeric,
    (p_order->>'delivery_longitude')::numeric,
    v_otp
  )
  returning id into v_order_id;

  insert into public.order_items (
    order_id,
    product_id,
    product_name,
    price,
    quantity,
    subtotal,
    diet,
    notes,
    customization
  )
  select
    v_order_id,
    nullif(item->>'product_id', ''),
    coalesce(nullif(item->>'product_name', ''), 'Item'),
    greatest(coalesce((item->>'price')::numeric, 0), 0),
    greatest(coalesce((item->>'quantity')::integer, 1), 1),
    greatest(coalesce((item->>'price')::numeric, 0), 0) * greatest(coalesce((item->>'quantity')::integer, 1), 1),
    case when item->>'diet' = 'non-veg' then 'non-veg'::public.diet_type else 'veg'::public.diet_type end,
    nullif(item->>'notes', ''),
    coalesce(item->'customization', '{}'::jsonb)
  from jsonb_array_elements(p_items) as item;

  return v_order_id;
end;
$$;

revoke all on function public.create_public_order(jsonb, jsonb) from public;
grant execute on function public.create_public_order(jsonb, jsonb) to anon, authenticated;
