-- ============================================================================
-- HealthyHub Shop Owner Portal — Complete Production Migration
-- Migration: 20261113160000_shop_owner_portal_production.sql
-- Idempotent: safe to run multiple times.
-- Covers all 19 Shop Owner modules, atomic RPCs, strict RLS, and storage.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. SHOPS & VERIFICATION EXTENSIONS
-- ----------------------------------------------------------------------------
alter table public.shops
  add column if not exists verification_status text not null default 'Approved',
  add column if not exists is_accepting_orders boolean not null default true,
  add column if not exists is_temporarily_closed boolean not null default false,
  add column if not exists closure_reason text,
  add column if not exists prep_time_mins integer not null default 25,
  add column if not exists min_order_amount numeric not null default 0,
  add column if not exists delivery_radius_km numeric not null default 5,
  add column if not exists free_delivery_threshold numeric not null default 499,
  add column if not exists fssai_number text,
  add column if not exists gst_number text,
  add column if not exists trade_license_number text,
  add column if not exists gps_lat numeric,
  add column if not exists gps_lng numeric,
  add column if not exists logo_url text,
  add column if not exists cover_url text,
  add column if not exists storefront_urls text[] not null default '{}'::text[];

-- Sync legacy and new column defaults
update public.shops
set verification_status = case
  when status = 'approved' then 'Approved'
  when status = 'rejected' then 'Rejected'
  when status = 'suspended' then 'Suspended'
  else 'Submitted'
end
where verification_status is null or verification_status = 'Approved';

-- ----------------------------------------------------------------------------
-- 2. PRIVATE PAYOUT ACCOUNTS
-- ----------------------------------------------------------------------------
create table if not exists public.shop_payout_accounts (
  shop_id uuid primary key references public.shops(id) on delete cascade,
  account_holder_name text,
  bank_name text,
  account_number text,
  ifsc_code text,
  upi_id text,
  settlement_frequency text not null default 'weekly',
  is_verified boolean not null default false,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

-- Ensure all columns exist if table was previously partially created
alter table public.shop_payout_accounts
  add column if not exists account_holder_name text,
  add column if not exists bank_name text,
  add column if not exists account_number text,
  add column if not exists ifsc_code text,
  add column if not exists upi_id text,
  add column if not exists settlement_frequency text not null default 'weekly',
  add column if not exists is_verified boolean not null default false,
  add column if not exists updated_at timestamp with time zone not null default now();

-- ----------------------------------------------------------------------------
-- 3. SHOP CATEGORIES (Catalog Module)
-- ----------------------------------------------------------------------------
create table if not exists public.shop_categories (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  slug text,
  description text,
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create index if not exists idx_shop_categories_shop_sort
  on public.shop_categories(shop_id, sort_order);

-- ----------------------------------------------------------------------------
-- 4. PRODUCTS EXTENSIONS
-- ----------------------------------------------------------------------------
alter table public.products
  add column if not exists sku text,
  add column if not exists is_veg boolean not null default true,
  add column if not exists is_archived boolean not null default false,
  add column if not exists is_out_of_stock boolean not null default false,
  add column if not exists daily_prep_limit integer,
  add column if not exists daily_prep_count integer not null default 0,
  add column if not exists prep_time_mins integer,
  add column if not exists shelf_life_hours integer,
  add column if not exists serving_size text,
  add column if not exists nutrition_info jsonb not null default '{}'::jsonb,
  add column if not exists ingredients_list text[] not null default '{}'::text[],
  add column if not exists allergens text[] not null default '{}'::text[],
  add column if not exists variants_sizes jsonb not null default '[]'::jsonb,
  add column if not exists addons_toppings_dressings jsonb not null default '[]'::jsonb,
  add column if not exists gallery_urls text[] not null default '{}'::text[],
  add column if not exists offer_price numeric,
  add column if not exists offer_start_at timestamp with time zone,
  add column if not exists offer_end_at timestamp with time zone;

-- ----------------------------------------------------------------------------
-- 5. COUPONS & OFFERS MODULE
-- ----------------------------------------------------------------------------
create table if not exists public.shop_coupons (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  code text not null,
  discount_type text not null default 'percentage', -- 'percentage' | 'fixed'
  discount_value numeric not null default 0,
  min_order_amount numeric not null default 0,
  max_discount_amount numeric,
  scope text not null default 'shop', -- 'shop' | 'product' | 'subscription' | 'first_order'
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

-- ----------------------------------------------------------------------------
-- 6. INVENTORY & RECIPES MODULE
-- ----------------------------------------------------------------------------
create table if not exists public.shop_ingredients (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  category text not null default 'Produce',
  unit text not null default 'kg',
  current_stock numeric not null default 0,
  reorder_threshold numeric not null default 10,
  cost_per_unit numeric not null default 0,
  expiry_date date,
  last_recount_at timestamp with time zone,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create index if not exists idx_shop_ingredients_shop
  on public.shop_ingredients(shop_id);

create table if not exists public.product_ingredient_recipes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_key text not null default 'regular',
  ingredient_id uuid not null references public.shop_ingredients(id) on delete cascade,
  quantity_required numeric not null default 1,
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_recipes_product
  on public.product_ingredient_recipes(product_id);

create table if not exists public.inventory_logs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  ingredient_id uuid references public.shop_ingredients(id) on delete cascade,
  change_type text not null default 'adjustment', -- 'restock' | 'usage' | 'wastage' | 'recount' | 'order_deduction'
  quantity_delta numeric not null default 0,
  previous_stock numeric,
  new_stock numeric,
  reason text,
  reference_order_id uuid references public.orders(id) on delete set null,
  performed_by uuid,
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_inventory_logs_shop_created
  on public.inventory_logs(shop_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 7. ORDERS & LIFECYCLE EXTENSIONS
-- ----------------------------------------------------------------------------
alter table public.orders
  add column if not exists rejection_reason text,
  add column if not exists cancellation_reason text,
  add column if not exists inventory_deducted boolean not null default false,
  add column if not exists order_status_history jsonb not null default '[]'::jsonb;

-- ----------------------------------------------------------------------------
-- 8. STAFF MANAGEMENT (Module 14)
-- ----------------------------------------------------------------------------
create table if not exists public.shop_staff (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  email text not null,
  phone text,
  role text not null default 'Kitchen Staff', -- 'Manager' | 'Kitchen Staff' | 'Order Manager'
  is_active boolean not null default true,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create index if not exists idx_shop_staff_shop_role
  on public.shop_staff(shop_id, role);

create table if not exists public.staff_activity_logs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  staff_id uuid references public.shop_staff(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone not null default now()
);

-- ----------------------------------------------------------------------------
-- 9. FOOD SAFETY & QUALITY (Module 16)
-- ----------------------------------------------------------------------------
create table if not exists public.food_safety_checklists (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  checklist_date date not null default current_date,
  shift text not null default 'morning', -- 'morning' | 'evening'
  items jsonb not null default '[]'::jsonb,
  verified_by text,
  notes text,
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_food_safety_shop_date
  on public.food_safety_checklists(shop_id, checklist_date desc);

-- ----------------------------------------------------------------------------
-- 10. REFUNDS & CANCELLATIONS (Module 15)
-- ----------------------------------------------------------------------------
create table if not exists public.shop_refunds (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  customer_name text,
  customer_phone text,
  amount numeric not null default 0,
  reason text not null,
  status text not null default 'pending', -- 'pending' | 'processing' | 'completed' | 'rejected'
  transaction_ref text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create index if not exists idx_shop_refunds_shop
  on public.shop_refunds(shop_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 11. SETTLEMENTS & PAYOUTS (Module 13)
-- ----------------------------------------------------------------------------
create table if not exists public.shop_settlements (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  settlement_number text not null,
  period_start timestamp with time zone not null,
  period_end timestamp with time zone not null,
  gross_sales numeric not null default 0,
  discounts numeric not null default 0,
  refunds numeric not null default 0,
  commission numeric not null default 0,
  taxes numeric not null default 0,
  net_payable numeric not null default 0,
  status text not null default 'pending', -- 'pending' | 'processing' | 'settled' | 'held'
  payout_account_id uuid,
  utr_reference text,
  settled_at timestamp with time zone,
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_shop_settlements_shop
  on public.shop_settlements(shop_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 12. NOTIFICATIONS & PREFERENCES (Module 17)
-- ----------------------------------------------------------------------------
create table if not exists public.shop_notifications (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid,
  type text not null default 'system', -- 'order' | 'subscription' | 'stock' | 'settlement' | 'safety' | 'system'
  title text not null,
  message text,
  order_id text,
  is_read boolean not null default false,
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_shop_notifications_shop_read
  on public.shop_notifications(shop_id, is_read, created_at desc);

create table if not exists public.shop_notification_preferences (
  shop_id uuid primary key references public.shops(id) on delete cascade,
  email_orders boolean not null default true,
  sms_orders boolean not null default true,
  sound_alerts boolean not null default true,
  low_stock_alerts boolean not null default true,
  expiry_alerts boolean not null default true,
  settlement_alerts boolean not null default true,
  updated_at timestamp with time zone not null default now()
);

-- ----------------------------------------------------------------------------
-- 13. HELP & SUPPORT TICKETS (Module 18)
-- ----------------------------------------------------------------------------
create table if not exists public.shop_support_tickets (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  ticket_number text not null,
  subject text not null,
  category text not null default 'technical', -- 'payment' | 'technical' | 'business' | 'quality' | 'general'
  priority text not null default 'medium', -- 'low' | 'medium' | 'high' | 'urgent'
  status text not null default 'open', -- 'open' | 'in_progress' | 'resolved' | 'closed'
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create index if not exists idx_shop_support_tickets_shop
  on public.shop_support_tickets(shop_id, created_at desc);

create table if not exists public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.shop_support_tickets(id) on delete cascade,
  sender_id uuid,
  sender_name text,
  sender_role text not null default 'shop_owner', -- 'shop_owner' | 'admin'
  message text not null,
  attachments text[] not null default '{}'::text[],
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_ticket_messages_ticket
  on public.support_ticket_messages(ticket_id, created_at asc);

-- ----------------------------------------------------------------------------
-- 14. HELPER FUNCTIONS: is_shop_owner & has_shop_role
-- ----------------------------------------------------------------------------
create or replace function public.is_shop_owner(p_shop_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.shops
    where id = p_shop_id
      and owner_id = auth.uid()
  );
$$;

create or replace function public.has_shop_role(p_shop_id uuid, p_roles text[])
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.shops
    where id = p_shop_id
      and owner_id = auth.uid()
  ) or exists (
    select 1 from public.shop_staff
    where shop_id = p_shop_id
      and (user_id = auth.uid() or lower(email) = lower((select email from auth.users where id = auth.uid())))
      and is_active = true
      and role = any(p_roles)
  );
$$;

-- Grant execute on helpers
grant execute on function public.is_shop_owner(uuid) to authenticated, anon;
grant execute on function public.has_shop_role(uuid, text[]) to authenticated, anon;

-- ----------------------------------------------------------------------------
-- 15. ATOMIC RPC: transition_order_status
-- ----------------------------------------------------------------------------
create or replace function public.transition_order_status(
  p_order_id uuid,
  p_new_status text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order record;
  v_normalized_status text := lower(btrim(p_new_status));
  v_recipe record;
  v_item record;
  v_history_entry jsonb;
begin
  -- Fetch order
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    return jsonb_build_object('success', false, 'error', 'Order not found.');
  end if;

  -- Verify ownership or authorized staff role
  if not (
    public.is_shop_owner(v_order.shop_id) or
    public.has_shop_role(v_order.shop_id, array['Manager', 'Order Manager', 'Kitchen Staff'])
  ) then
    return jsonb_build_object('success', false, 'error', 'You are not authorized to update orders for this kitchen.');
  end if;

  -- Kitchen staff can only set preparing or ready_for_pickup
  if not (public.is_shop_owner(v_order.shop_id) or public.has_shop_role(v_order.shop_id, array['Manager', 'Order Manager'])) then
    if v_normalized_status not in ('preparing', 'ready_for_pickup') then
      return jsonb_build_object('success', false, 'error', 'Kitchen staff can only start preparing or mark ready for pickup.');
    end if;
  end if;

  -- Build status history entry
  v_history_entry := jsonb_build_object(
    'from_status', v_order.order_status,
    'to_status', v_normalized_status,
    'reason', p_reason,
    'timestamp', now(),
    'by_user', auth.uid()
  );

  -- Perform status update
  update public.orders
  set
    order_status = v_normalized_status,
    rejection_reason = case when v_normalized_status = 'rejected' then coalesce(p_reason, rejection_reason) else rejection_reason end,
    cancellation_reason = case when v_normalized_status = 'cancelled' then coalesce(p_reason, cancellation_reason) else cancellation_reason end,
    order_status_history = coalesce(order_status_history, '[]'::jsonb) || jsonb_build_array(v_history_entry),
    accepted_at = case when v_normalized_status = 'accepted' and accepted_at is null then now() else accepted_at end,
    preparing_at = case when v_normalized_status = 'preparing' and preparing_at is null then now() else preparing_at end,
    ready_at = case when v_normalized_status = 'ready_for_pickup' and ready_at is null then now() else ready_at end,
    completed_at = case when v_normalized_status = 'completed' and completed_at is null then now() else completed_at end,
    cancelled_at = case when v_normalized_status in ('cancelled', 'rejected') and cancelled_at is null then now() else cancelled_at end,
    updated_at = now()
  where id = p_order_id;

  -- Idempotent stock deduction on 'accepted': only execute once
  if v_normalized_status = 'accepted' and coalesce(v_order.inventory_deducted, false) = false then
    -- Deduct ingredients according to recipes
    for v_item in select product_id, quantity from public.order_items where order_id = p_order_id loop
      if v_item.product_id is not null then
        for v_recipe in
          select ingredient_id, quantity_required
          from public.product_ingredient_recipes
          where product_id = v_item.product_id
        loop
          update public.shop_ingredients
          set current_stock = greatest(0, current_stock - (v_recipe.quantity_required * coalesce(v_item.quantity, 1))),
              updated_at = now()
          where id = v_recipe.ingredient_id;

          insert into public.inventory_logs (
            shop_id,
            ingredient_id,
            change_type,
            quantity_delta,
            reason,
            reference_order_id,
            performed_by
          ) values (
            v_order.shop_id,
            v_recipe.ingredient_id,
            'order_deduction',
            -(v_recipe.quantity_required * coalesce(v_item.quantity, 1)),
            'Automatic deduction for Order #' || coalesce(v_order.order_number, p_order_id::text),
            p_order_id,
            auth.uid()
          );
        end loop;
      end if;
    end loop;

    update public.orders set inventory_deducted = true where id = p_order_id;
  end if;

  -- Also log to public.order_events for customer live tracking timeline
  insert into public.order_events (order_id, shop_id, status, note, actor_role)
  values (
    p_order_id,
    v_order.shop_id,
    v_normalized_status,
    p_reason,
    'shop_owner'
  );

  return jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'new_status', v_normalized_status
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 16. ATOMIC RPC: validate_shop_coupon
-- ----------------------------------------------------------------------------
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

  -- Compute discount amount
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

-- ----------------------------------------------------------------------------
-- 17. ATOMIC RPC: adjust_ingredient_stock
-- ----------------------------------------------------------------------------
create or replace function public.adjust_ingredient_stock(
  p_ingredient_id uuid,
  p_delta numeric,
  p_change_type text default 'adjustment',
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ingredient record;
  v_new_stock numeric;
begin
  select * into v_ingredient
  from public.shop_ingredients
  where id = p_ingredient_id;

  if not found then
    return jsonb_build_object('success', false, 'error', 'Ingredient not found.');
  end if;

  if not (
    public.is_shop_owner(v_ingredient.shop_id) or
    public.has_shop_role(v_ingredient.shop_id, array['Manager', 'Kitchen Staff'])
  ) then
    return jsonb_build_object('success', false, 'error', 'Unauthorized to adjust inventory for this shop.');
  end if;

  v_new_stock := v_ingredient.current_stock + coalesce(p_delta, 0);
  if v_new_stock < 0 then
    return jsonb_build_object('success', false, 'error', 'Stock cannot be reduced below zero.');
  end if;

  update public.shop_ingredients
  set current_stock = v_new_stock,
      last_recount_at = case when p_change_type = 'recount' then now() else last_recount_at end,
      updated_at = now()
  where id = p_ingredient_id;

  insert into public.inventory_logs (
    shop_id,
    ingredient_id,
    change_type,
    quantity_delta,
    previous_stock,
    new_stock,
    reason,
    performed_by
  ) values (
    v_ingredient.shop_id,
    p_ingredient_id,
    coalesce(p_change_type, 'adjustment'),
    p_delta,
    v_ingredient.current_stock,
    v_new_stock,
    p_reason,
    auth.uid()
  );

  return jsonb_build_object(
    'success', true,
    'ingredient_id', p_ingredient_id,
    'new_stock', v_new_stock
  );
end;
$$;

grant execute on function public.transition_order_status(uuid, text, text) to authenticated, anon;
grant execute on function public.validate_shop_coupon(uuid, text, numeric, text, uuid[]) to authenticated, anon;
grant execute on function public.adjust_ingredient_stock(uuid, numeric, text, text) to authenticated, anon;

-- ----------------------------------------------------------------------------
-- 18. RLS POLICIES FOR NEW & EXTENDED TABLES
-- ----------------------------------------------------------------------------
alter table public.shop_payout_accounts enable row level security;
alter table public.shop_categories enable row level security;
alter table public.shop_coupons enable row level security;
alter table public.coupon_usages enable row level security;
alter table public.shop_ingredients enable row level security;
alter table public.product_ingredient_recipes enable row level security;
alter table public.inventory_logs enable row level security;
alter table public.shop_staff enable row level security;
alter table public.staff_activity_logs enable row level security;
alter table public.food_safety_checklists enable row level security;
alter table public.shop_refunds enable row level security;
alter table public.shop_settlements enable row level security;
alter table public.shop_notifications enable row level security;
alter table public.shop_notification_preferences enable row level security;
alter table public.shop_support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;

-- Payout Accounts: Owner and Manager ONLY (Kitchen Staff / Order Manager BLOCKED)
drop policy if exists "shop_payout_accounts_owner_manager" on public.shop_payout_accounts;
create policy "shop_payout_accounts_owner_manager" on public.shop_payout_accounts
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager'])
  );

-- Shop Categories: Public view, Owner/Manager/Staff write
drop policy if exists "shop_categories_public_view" on public.shop_categories;
create policy "shop_categories_public_view" on public.shop_categories
  for select using (true);

drop policy if exists "shop_categories_owner_manage" on public.shop_categories;
create policy "shop_categories_owner_manage" on public.shop_categories
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager'])
  );

-- Shop Coupons: Public select active, Owner/Manager write
drop policy if exists "shop_coupons_select" on public.shop_coupons;
create policy "shop_coupons_select" on public.shop_coupons
  for select using (is_active = true or public.is_shop_owner(shop_id));

drop policy if exists "shop_coupons_manage" on public.shop_coupons;
create policy "shop_coupons_manage" on public.shop_coupons
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager'])
  );

-- Ingredients & Recipes: Owner, Manager, Kitchen Staff
drop policy if exists "shop_ingredients_access" on public.shop_ingredients;
create policy "shop_ingredients_access" on public.shop_ingredients
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager', 'Kitchen Staff'])
  );

drop policy if exists "product_recipes_access" on public.product_ingredient_recipes;
create policy "product_recipes_access" on public.product_ingredient_recipes
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager', 'Kitchen Staff'])
  );

drop policy if exists "inventory_logs_access" on public.inventory_logs;
create policy "inventory_logs_access" on public.inventory_logs
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager', 'Kitchen Staff'])
  );

-- Staff & Activity Logs: Owner and Manager
drop policy if exists "shop_staff_access" on public.shop_staff;
create policy "shop_staff_access" on public.shop_staff
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager'])
  );

drop policy if exists "staff_activity_logs_access" on public.staff_activity_logs;
create policy "staff_activity_logs_access" on public.staff_activity_logs
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager'])
  );

-- Food Safety: Owner, Manager, Kitchen Staff
drop policy if exists "food_safety_access" on public.food_safety_checklists;
create policy "food_safety_access" on public.food_safety_checklists
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager', 'Kitchen Staff'])
  );

-- Settlements: Owner and Manager ONLY. Lock settled payout rows against updates
drop policy if exists "shop_settlements_select" on public.shop_settlements;
create policy "shop_settlements_select" on public.shop_settlements
  for select using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager'])
  );

drop policy if exists "shop_settlements_modify" on public.shop_settlements;
create policy "shop_settlements_modify" on public.shop_settlements
  for update using (
    (public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager']))
    and status != 'settled'
  );

-- Refunds: Owner, Manager, Order Manager
drop policy if exists "shop_refunds_access" on public.shop_refunds;
create policy "shop_refunds_access" on public.shop_refunds
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager', 'Order Manager'])
  );

-- Notifications & Preferences: All authorized shop actors
drop policy if exists "shop_notifications_access" on public.shop_notifications;
create policy "shop_notifications_access" on public.shop_notifications
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager', 'Order Manager', 'Kitchen Staff'])
  );

drop policy if exists "shop_notification_preferences_access" on public.shop_notification_preferences;
create policy "shop_notification_preferences_access" on public.shop_notification_preferences
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager'])
  );

-- Support Tickets & Messages: Owner and Manager
drop policy if exists "shop_support_tickets_access" on public.shop_support_tickets;
create policy "shop_support_tickets_access" on public.shop_support_tickets
  for all using (
    public.is_shop_owner(shop_id) or public.has_shop_role(shop_id, array['Manager'])
  );

drop policy if exists "support_ticket_messages_access" on public.support_ticket_messages;
create policy "support_ticket_messages_access" on public.support_ticket_messages
  for all using (
    exists (
      select 1 from public.shop_support_tickets t
      where t.id = ticket_id
        and (public.is_shop_owner(t.shop_id) or public.has_shop_role(t.shop_id, array['Manager']))
    )
  );

-- ----------------------------------------------------------------------------
-- 19. STORAGE BUCKETS CONFIGURATION
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('shop-assets', 'shop-assets', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('shop-verification-docs', 'shop-verification-docs', false)
on conflict (id) do nothing;
