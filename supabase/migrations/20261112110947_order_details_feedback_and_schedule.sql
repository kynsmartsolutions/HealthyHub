alter table public.orders
  add column if not exists delivery_fee numeric(10, 2) not null default 0,
  add column if not exists delivery_date text,
  add column if not exists delivery_slot text,
  add column if not exists delivery_mode text,
  add column if not exists delivery_schedule jsonb not null default '[]'::jsonb,
  add column if not exists estimated_delivery text,
  add column if not exists landmark text,
  add column if not exists payment_reference text,
  add column if not exists payment_method_label text,
  add column if not exists payment_is_demo boolean not null default false,
  add column if not exists promo_code text;

alter table public.order_items
  add column if not exists customization jsonb not null default '{}'::jsonb;

create index if not exists orders_order_number_idx on public.orders (order_number);

create or replace function public.orders_before_insert()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_rate numeric(5,2) := 15.00;
  v_base numeric(10,2);
begin
  if new.order_number is null or btrim(new.order_number) = '' then
    new.order_number := 'HH-' || to_char(now(), 'YYMMDDHH24MISS') || lpad(floor(random() * 1000)::text, 3, '0');
  end if;

  if new.shop_id is not null then
    select commission_rate into v_rate from public.shops where id = new.shop_id;
    v_rate := coalesce(v_rate, 15.00);
  end if;

  v_base := coalesce(
    nullif(new.items_total, 0),
    greatest(0, new.total_amount - coalesce(new.delivery_fee, 0) - coalesce(new.tax_amount, 0) + coalesce(new.discount_amount, 0))
  );

  if not public.is_admin() and not public.is_service_role() then
    new.order_status := 'placed';
    new.commission_amount := round(v_base * v_rate / 100.0, 2);
    new.net_amount := round(v_base - round(v_base * v_rate / 100.0, 2), 2);
  else
    new.commission_amount := coalesce(new.commission_amount, round(v_base * v_rate / 100.0, 2));
    new.net_amount := coalesce(new.net_amount, round(v_base - new.commission_amount, 2));
  end if;

  new.updated_at := now();
  return new;
end;
$function$;

create or replace function public.get_public_order_details(p_order_number text, p_phone text)
returns jsonb
language sql
security definer
set search_path to 'public'
as $function$
  select jsonb_build_object(
    'order_number', o.order_number,
    'order_status', o.order_status::text,
    'delivery_status', da.status::text,
    'created_at', o.created_at,
    'updated_at', o.updated_at,
    'shop_name', s.name,
    'customer', jsonb_build_object(
      'name', o.customer_name,
      'phone', o.customer_phone,
      'address', o.delivery_address,
      'city', o.locality,
      'pincode', o.pincode,
      'landmark', o.landmark,
      'latitude', o.delivery_latitude,
      'longitude', o.delivery_longitude
    ),
    'delivery', jsonb_build_object(
      'date', coalesce(o.delivery_date, to_char(o.created_at, 'DD Mon YYYY')),
      'slot', coalesce(o.delivery_slot, 'Scheduled by kitchen'),
      'mode', coalesce(o.delivery_mode, 'instant'),
      'instructions', o.delivery_notes,
      'days', coalesce(o.delivery_schedule, '[]'::jsonb),
      'estimated', o.estimated_delivery
    ),
    'payment', jsonb_build_object(
      'method', case when o.payment_method = 'cod' then 'cod' else 'online' end,
      'method_label', coalesce(o.payment_method_label, case when o.payment_method = 'cod' then 'Cash on Delivery' else 'Online payment' end),
      'status', o.payment_status,
      'transaction_id', coalesce(o.payment_reference, o.order_number),
      'is_demo', coalesce(o.payment_is_demo, false)
    ),
    'pricing', jsonb_build_object(
      'subtotal', coalesce(
        o.items_total,
        (select coalesce(sum(oi.subtotal), 0) from public.order_items oi where oi.order_id = o.id),
        0
      ),
      'delivery_fee', coalesce(o.delivery_fee, 0),
      'taxes', coalesce(o.tax_amount, 0),
      'discount', coalesce(o.discount_amount, 0),
      'promo_code', o.promo_code,
      'total', o.total_amount
    ),
    'items', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', oi.id,
            'product_id', oi.product_id,
            'name', oi.product_name,
            'price', oi.price,
            'qty', oi.quantity,
            'subtotal', oi.subtotal,
            'diet', oi.diet::text,
            'notes', oi.notes,
            'customization', coalesce(oi.customization, '{}'::jsonb)
          )
          order by oi.id
        )
        from public.order_items oi
        where oi.order_id = o.id
      ),
      '[]'::jsonb
    ),
    'feedback', (
      select jsonb_build_object(
        'rating', r.rating,
        'comment', r.comment,
        'category', r.category,
        'submittedAt', r.created_at
      )
      from public.reviews r
      where r.order_id = o.id
      order by r.created_at desc
      limit 1
    )
  )
  from public.orders o
  left join public.shops s on s.id = o.shop_id
  left join lateral (
    select d.status
    from public.delivery_assignments d
    where d.order_id = o.id
    order by d.assigned_at desc
    limit 1
  ) da on true
  where upper(btrim(o.order_number)) = upper(btrim(p_order_number, '# '))
    and regexp_replace(o.customer_phone, '[^0-9]', '', 'g') = regexp_replace(p_phone, '[^0-9]', '', 'g')
  limit 1;
$function$;

create or replace function public.submit_public_order_feedback(
  p_order_number text,
  p_phone text,
  p_rating integer,
  p_comment text default null,
  p_category text default 'general'
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_order public.orders%rowtype;
  v_review public.reviews%rowtype;
  v_category text;
  v_comment text;
begin
  select * into v_order
  from public.orders
  where upper(btrim(order_number)) = upper(btrim(p_order_number, '# '))
    and regexp_replace(customer_phone, '[^0-9]', '', 'g') = regexp_replace(p_phone, '[^0-9]', '', 'g')
  limit 1;

  if not found then
    raise exception 'Order not found. Check the order number and mobile number.' using errcode = 'P0002';
  end if;

  if v_order.order_status not in ('delivered', 'completed') then
    raise exception 'Feedback is available after the order is delivered.' using errcode = '22023';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5.' using errcode = '22023';
  end if;

  v_category := lower(coalesce(nullif(btrim(p_category), ''), 'general'));
  if v_category not in ('food_quality', 'delivery', 'packaging', 'general') then
    v_category := 'general';
  end if;
  v_comment := left(nullif(btrim(coalesce(p_comment, '')), ''), 2000);

  select * into v_review
  from public.reviews
  where order_id = v_order.id
  order by created_at desc
  limit 1;

  if found then
    update public.reviews
    set rating = p_rating,
        comment = v_comment,
        category = v_category,
        is_addressed = false
    where id = v_review.id
    returning * into v_review;
  else
    insert into public.reviews
      (order_id, shop_id, delivery_boy_id, customer_name, rating, comment, category)
    values
      (v_order.id, v_order.shop_id, v_order.delivery_boy_id, v_order.customer_name, p_rating, v_comment, v_category)
    returning * into v_review;
  end if;

  return jsonb_build_object(
    'id', v_review.id,
    'rating', v_review.rating,
    'comment', v_review.comment,
    'category', v_review.category,
    'submittedAt', v_review.created_at
  );
end;
$function$;

revoke all on function public.get_public_order_details(text, text) from public;
grant execute on function public.get_public_order_details(text, text) to anon, authenticated, service_role;
revoke all on function public.submit_public_order_feedback(text, text, integer, text, text) from public;
grant execute on function public.submit_public_order_feedback(text, text, integer, text, text) to anon, authenticated, service_role;
