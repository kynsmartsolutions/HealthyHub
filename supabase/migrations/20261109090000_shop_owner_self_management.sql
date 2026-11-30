-- ============================================================================
-- HealthyHub — Shop owner self-management
-- Idempotent: safe to run multiple times in the Supabase SQL Editor.
--
-- Adds soft-delete/archive and offer scheduling to products, richer shop
-- profile/schedule/delivery settings, stock history, automatic stock
-- deduction/restoration for orders, and hardening so shop owners cannot
-- rewrite review content.
-- ============================================================================

-- 1. PRODUCTS — archive + offer window
alter table public.products
  add column if not exists is_deleted boolean not null default false,
  add column if not exists deleted_at timestamp with time zone,
  add column if not exists offer_starts_at timestamp with time zone,
  add column if not exists offer_ends_at timestamp with time zone,
  add column if not exists offer_banner_url text;

-- 2. SHOPS — schedule, holidays, delivery and notification settings
alter table public.shops
  add column if not exists weekly_schedule jsonb not null default '{}'::jsonb,
  add column if not exists holidays jsonb not null default '[]'::jsonb,
  add column if not exists temporarily_closed boolean not null default false,
  add column if not exists closure_note text,
  add column if not exists delivery_fee numeric not null default 40,
  add column if not exists free_delivery_above numeric not null default 499,
  add column if not exists delivery_slots jsonb not null default '[]'::jsonb,
  add column if not exists notification_prefs jsonb not null default '{}'::jsonb;

-- 3. ORDERS — one-time stock restoration marker
alter table public.orders
  add column if not exists stock_restored_at timestamp with time zone;

-- 4. STOCK HISTORY
create table if not exists public.stock_history (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  inventory_id uuid references public.inventory(id) on delete set null,
  change_type text not null default 'adjustment',
  quantity_delta numeric not null default 0,
  previous_stock numeric,
  new_stock numeric,
  reason text,
  actor_id uuid,
  created_at timestamp with time zone not null default now()
);

create index if not exists stock_history_shop_created_idx
  on public.stock_history (shop_id, created_at desc);
create index if not exists stock_history_product_idx
  on public.stock_history (product_id);
create index if not exists stock_history_inventory_idx
  on public.stock_history (inventory_id);

alter table public.stock_history enable row level security;

drop policy if exists "stock_history_owner_read" on public.stock_history;
create policy "stock_history_owner_read" on public.stock_history
  for select using (public.owns_shop(shop_id) or public.is_admin());

-- 5. UPDATED_AT TRIGGERS
drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists inventory_set_updated_at on public.inventory;
create trigger inventory_set_updated_at
  before update on public.inventory
  for each row execute function public.set_updated_at();

-- 6. DEDUCT STOCK WHEN ORDER ITEMS ARE CREATED
create or replace function public.handle_order_item_stock()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_product public.products%rowtype;
  v_prev integer;
  v_new integer;
  v_owner uuid;
begin
  if new.product_id is null then
    return new;
  end if;

  select * into v_product from public.products where id::text = new.product_id for update;
  if not found then
    return new;
  end if;

  v_prev := v_product.stock_quantity;
  v_new := greatest(0, v_prev - coalesce(new.quantity, 0));

  update public.products
    set stock_quantity = v_new
    where id = v_product.id;

  insert into public.stock_history
    (shop_id, product_id, change_type, quantity_delta, previous_stock, new_stock, reason, actor_id)
  values
    (v_product.shop_id, v_product.id, 'order_deduction', -coalesce(new.quantity, 0), v_prev, v_new,
     'Order ' || coalesce(new.order_id::text, ''), auth.uid());

  if v_new <= v_product.low_stock_threshold and v_prev > v_product.low_stock_threshold then
    select owner_id into v_owner from public.shops where id = v_product.shop_id;
    insert into public.notifications (user_id, shop_id, order_id, type, title, message, audience)
    values (v_owner, v_product.shop_id, new.order_id, 'system', 'Low stock alert',
      v_product.name || ' is down to ' || v_new || ' ' || v_product.stock_unit || '.', 'shop_owner');
  end if;

  return new;
end;
$function$;

drop trigger if exists order_items_stock_deduction on public.order_items;
create trigger order_items_stock_deduction
  after insert on public.order_items
  for each row execute function public.handle_order_item_stock();

-- 7. RESTORE STOCK WHEN AN ORDER IS CANCELLED/REJECTED
create or replace function public.restore_order_stock()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  r record;
  v_prev integer;
  v_new integer;
begin
  if new.order_status is distinct from old.order_status
     and new.order_status in ('cancelled', 'rejected')
     and new.stock_restored_at is null then
    for r in
      select product_id, sum(quantity)::int as qty
      from public.order_items
      where order_id = new.id and product_id is not null
      group by product_id
    loop
      select stock_quantity into v_prev from public.products where id::text = r.product_id for update;
      if found then
        v_new := v_prev + r.qty;
        update public.products set stock_quantity = v_new where id::text = r.product_id;
        insert into public.stock_history
          (shop_id, product_id, change_type, quantity_delta, previous_stock, new_stock, reason, actor_id)
        select p.shop_id, p.id, 'order_restore', r.qty, v_prev, v_new,
               'Order ' || new.order_number || ' ' || new.order_status::text, auth.uid()
        from public.products p where p.id::text = r.product_id;
      end if;
    end loop;
    new.stock_restored_at := now();
  end if;
  return new;
end;
$function$;

drop trigger if exists orders_restore_stock on public.orders;
create trigger orders_restore_stock
  before update of order_status on public.orders
  for each row execute function public.restore_order_stock();

-- 8. REVIEWS — owners may only change reply/flag fields
create or replace function public.protect_review_owner_fields()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not public.is_admin() and not public.is_service_role() then
    new.id := old.id;
    new.order_id := old.order_id;
    new.shop_id := old.shop_id;
    new.delivery_boy_id := old.delivery_boy_id;
    new.customer_name := old.customer_name;
    new.rating := old.rating;
    new.comment := old.comment;
    new.category := old.category;
    new.food_item_name := old.food_item_name;
    new.image_url := old.image_url;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$function$;

drop trigger if exists reviews_protect_owner_fields on public.reviews;
create trigger reviews_protect_owner_fields
  before update on public.reviews
  for each row execute function public.protect_review_owner_fields();

-- 9. RLS — customers only see live products of approved shops
drop policy if exists "products_view" on public.products;
create policy "products_view" on public.products
  for select using (
    exists (
      select 1 from public.shops s
      where s.id = products.shop_id
        and (
          s.owner_id = auth.uid()
          or public.is_admin()
          or (s.status = 'approved'::shop_status and products.is_deleted = false)
        )
    )
  );

-- 10. RLS — review inserts must belong to the signed-in customer
drop policy if exists "Authenticated users create reviews" on public.reviews;
create policy "Authenticated users create reviews" on public.reviews
  for insert to authenticated
  with check (
    shop_id is not null
    and (
      order_id is null
      or exists (
        select 1 from public.orders o
        where o.id = reviews.order_id
          and (
            o.customer_id = auth.uid()
            or o.customer_phone = (select p.phone from public.profiles p where p.id = auth.uid())
          )
      )
    )
  );
