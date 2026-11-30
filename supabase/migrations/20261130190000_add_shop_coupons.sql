create table if not exists public.shop_coupons (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  code text not null,
  discount_type text not null default 'percentage',
  discount_value numeric not null default 0,
  min_order_amount numeric not null default 0,
  max_discount_amount numeric,
  scope text not null default 'shop',
  applicable_product_ids text[] not null default '{}'::text[],
  usage_limit integer,
  used_count integer not null default 0,
  start_at timestamp with time zone not null default now(),
  end_at timestamp with time zone,
  is_active boolean not null default true,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create index if not exists idx_shop_coupons_shop_code
  on public.shop_coupons(shop_id, lower(code));

create table if not exists public.coupon_usages (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.shop_coupons(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  customer_id uuid,
  customer_phone text,
  discount_applied numeric not null default 0,
  used_at timestamp with time zone not null default now()
);

alter table public.shop_coupons enable row level security;
alter table public.coupon_usages enable row level security;

drop policy if exists "shop_coupons_select" on public.shop_coupons;
create policy "shop_coupons_select" on public.shop_coupons
  for select using (is_active = true or public.owns_shop(shop_id) or public.is_admin());

drop policy if exists "shop_coupons_manage" on public.shop_coupons;
create policy "shop_coupons_manage" on public.shop_coupons
  for all
  using (public.owns_shop(shop_id) or public.is_admin())
  with check (public.owns_shop(shop_id) or public.is_admin());

drop policy if exists "coupon_usages_owner_read" on public.coupon_usages;
create policy "coupon_usages_owner_read" on public.coupon_usages
  for select using (
    exists (
      select 1 from public.shop_coupons c
      where c.id = coupon_usages.coupon_id
        and (public.owns_shop(c.shop_id) or public.is_admin())
    )
  );

create or replace function public.validate_shop_coupon(
  p_shop_id uuid,
  p_code text,
  p_cart_amount numeric,
  p_customer_phone text default null,
  p_product_ids uuid[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_coupon record;
  v_clean_code text := upper(btrim(coalesce(p_code, '')));
  v_discount numeric := 0;
  v_has_past_orders boolean := false;
begin
  if v_clean_code = '' then
    return jsonb_build_object('valid', false, 'message', 'Please enter a coupon code.');
  end if;

  select * into v_coupon
  from public.shop_coupons
  where shop_id = p_shop_id
    and upper(code) = v_clean_code
    and is_active = true;

  if not found then
    return jsonb_build_object('valid', false, 'message', 'Invalid or inactive coupon code.');
  end if;

  if v_coupon.start_at > now() then
    return jsonb_build_object('valid', false, 'message', 'Coupon offer has not started yet.');
  end if;

  if v_coupon.end_at is not null and v_coupon.end_at < now() then
    return jsonb_build_object('valid', false, 'message', 'This coupon code has expired.');
  end if;

  if v_coupon.usage_limit is not null and v_coupon.used_count >= v_coupon.usage_limit then
    return jsonb_build_object('valid', false, 'message', 'This coupon has reached its total usage limit.');
  end if;

  if coalesce(p_cart_amount, 0) < v_coupon.min_order_amount then
    return jsonb_build_object(
      'valid', false,
      'message', 'Minimum order amount for this coupon is ₹' || v_coupon.min_order_amount::text || '.'
    );
  end if;

  if v_coupon.scope = 'first_order' and p_customer_phone is not null then
    select exists (
      select 1 from public.orders
      where shop_id = p_shop_id
        and customer_phone = p_customer_phone
        and order_status in ('completed', 'accepted', 'preparing', 'ready_for_pickup')
    ) into v_has_past_orders;

    if v_has_past_orders then
      return jsonb_build_object('valid', false, 'message', 'This coupon is valid only on your first order.');
    end if;
  end if;

  if v_coupon.discount_type = 'fixed' then
    v_discount := least(coalesce(p_cart_amount, 0), v_coupon.discount_value);
  else
    v_discount := round((coalesce(p_cart_amount, 0) * v_coupon.discount_value) / 100, 2);
    if v_coupon.max_discount_amount is not null and v_coupon.max_discount_amount > 0 then
      v_discount := least(v_discount, v_coupon.max_discount_amount);
    end if;
  end if;

  return jsonb_build_object(
    'valid', true,
    'code', v_coupon.code,
    'discount', v_discount,
    'discount_type', v_coupon.discount_type,
    'discount_value', v_coupon.discount_value,
    'message', 'Coupon ' || v_coupon.code || ' applied successfully!'
  );
end;
$$;

revoke all on function public.validate_shop_coupon(uuid, text, numeric, text, uuid[]) from public, anon;
grant execute on function public.validate_shop_coupon(uuid, text, numeric, text, uuid[]) to authenticated;
