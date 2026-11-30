-- ============================================================================
-- HealthyHub Admin Operations Backend
-- Adds: RBAC, hyperlocal dispatch, geo warnings, support tickets, ledger,
--       payout holds/refunds, atomic stock adjustments, settings cache table.
-- Idempotent and additive. Safe to run more than once.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ADMIN RBAC
-- ----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists admin_role text,
  add column if not exists admin_permissions jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_admin_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_admin_role_check
      check (admin_role is null or admin_role in ('super_admin', 'operations_manager', 'support_executive'));
  end if;
end $$;

create index if not exists idx_profiles_admin_role
  on public.profiles(admin_role)
  where admin_role is not null;

create or replace function public.admin_role_of()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p.role = 'admin' then coalesce(p.admin_role, 'super_admin')
    else null
  end
  from public.profiles p
  where p.id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.admin_role_of() is not null, false);
$$;

create or replace function public.admin_has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with admin as (
    select
      coalesce(p.admin_role, 'super_admin') as role,
      coalesce(p.admin_permissions, '{}'::jsonb) as perms
    from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
  select case
    when not exists (select 1 from admin) then false
    when (select role from admin) = 'super_admin' then true
    when (select perms from admin) ? p_permission
      then (select perms from admin) ->> p_permission in ('true', 't', '1', 'yes')
    when (select role from admin) = 'operations_manager' then p_permission in (
      'orders_read', 'orders_update', 'dispatch_manage',
      'products_read', 'products_update', 'inventory_update',
      'shops_read', 'shops_update', 'riders_read', 'riders_update',
      'customers_read', 'analytics_read', 'support_read',
      'notifications_send', 'earnings_read'
    )
    when (select role from admin) = 'support_executive' then p_permission in (
      'orders_read', 'customers_read', 'support_read', 'support_manage',
      'refund_approve', 'notifications_read'
    )
    else false
  end;
$$;

create or replace function public.admin_refund_limit()
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select case public.admin_role_of()
    when 'super_admin' then null::numeric
    when 'support_executive' then 500::numeric
    else 0::numeric
  end;
$$;

-- Block non-admins (and non-super-admins) from changing admin privileges.
create or replace function public.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    new.role is distinct from old.role
    or new.admin_role is distinct from old.admin_role
    or new.admin_permissions is distinct from old.admin_permissions
  )
  and coalesce(auth.role(), 'service_role') <> 'service_role'
  and not public.is_admin() then
    raise exception 'Only an administrator can change account roles';
  end if;

  if (
    (new.admin_role is distinct from old.admin_role
      or new.admin_permissions is distinct from old.admin_permissions)
  )
  and coalesce(auth.role(), 'service_role') <> 'service_role'
  and public.admin_role_of() is distinct from 'super_admin' then
    raise exception 'Only a super administrator can change admin privileges';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_profile_role on public.profiles;
create trigger guard_profile_role
  before update on public.profiles
  for each row execute function public.guard_profile_role();

-- ----------------------------------------------------------------------------
-- 2. ORDER GEO + FINANCIAL COLUMNS
-- ----------------------------------------------------------------------------
alter table public.orders
  add column if not exists items_total numeric(10, 2),
  add column if not exists tax_amount numeric(10, 2) not null default 0,
  add column if not exists discount_amount numeric(10, 2) not null default 0,
  add column if not exists gross_amount numeric(10, 2),
  add column if not exists distance_km numeric(8, 2),
  add column if not exists is_out_of_zone boolean not null default false,
  add column if not exists zone_warning text,
  add column if not exists dispatch_status text not null default 'pending',
  add column if not exists auto_assigned_at timestamp with time zone,
  add column if not exists rider_payout_amount numeric(10, 2) not null default 0,
  add column if not exists platform_distance_incentive numeric(10, 2) not null default 0,
  add column if not exists ledger_posted_at timestamp with time zone;

create index if not exists idx_orders_zone_flag on public.orders(is_out_of_zone);
create index if not exists idx_orders_dispatch_status on public.orders(dispatch_status);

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

create or replace function public.set_order_geo_flags()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_lat numeric;
  v_shop_lng numeric;
  v_distance numeric;
begin
  if new.shop_id is not null and new.delivery_latitude is not null and new.delivery_longitude is not null then
    select latitude, longitude into v_shop_lat, v_shop_lng
    from public.shops where id = new.shop_id;

    v_distance := public.haversine_km(v_shop_lat, v_shop_lng, new.delivery_latitude, new.delivery_longitude);
    if v_distance is not null then
      new.distance_km := v_distance;
      new.is_out_of_zone := v_distance > 5.0;
      new.zone_warning := case when v_distance > 5.0 then 'Out of 5KM Delivery Zone' else null end;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_set_geo_flags on public.orders;
create trigger orders_set_geo_flags
  before insert or update of shop_id, delivery_latitude, delivery_longitude
  on public.orders
  for each row execute function public.set_order_geo_flags();

-- ----------------------------------------------------------------------------
-- 3. DELIVERY PROFILE LIVE STATE
-- ----------------------------------------------------------------------------
alter table public.delivery_profiles
  add column if not exists is_online boolean not null default false,
  add column if not exists battery_percent integer not null default 100,
  add column if not exists last_ping_at timestamp with time zone;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'delivery_profiles_battery_check'
      and conrelid = 'public.delivery_profiles'::regclass
  ) then
    alter table public.delivery_profiles
      add constraint delivery_profiles_battery_check
      check (battery_percent between 0 and 100);
  end if;
end $$;

create index if not exists idx_delivery_online_idle
  on public.delivery_profiles(is_approved, is_online, current_orders_count);

-- ----------------------------------------------------------------------------
-- 4. PRODUCT EMERGENCY OVERRIDE + IDEMPOTENT STOCK ADJUSTMENTS
-- ----------------------------------------------------------------------------
alter table public.products
  add column if not exists emergency_out_of_stock boolean not null default false,
  add column if not exists emergency_reason text,
  add column if not exists emergency_set_at timestamp with time zone,
  add column if not exists emergency_set_by uuid references public.profiles(id) on delete set null;

create table if not exists public.stock_movement_requests (
  reference text primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone not null default timezone('utc', now())
);

alter table public.stock_movement_requests enable row level security;

drop policy if exists "stock_movement_requests_admin" on public.stock_movement_requests;
create policy "stock_movement_requests_admin"
  on public.stock_movement_requests for all
  using (public.is_admin() and public.admin_has_permission('inventory_update'))
  with check (public.is_admin() and public.admin_has_permission('inventory_update'));

create or replace function public.decrement_product_stock(
  p_product_id uuid,
  p_quantity integer,
  p_reference text default null
)
returns public.products
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_new integer;
  v_owner uuid;
  v_claimed boolean := true;
begin
  if coalesce(p_quantity, 0) <= 0 then
    raise exception 'Quantity must be greater than zero';
  end if;

  select * into v_product from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found';
  end if;

  if not public.is_admin() and not public.owns_shop(v_product.shop_id) then
    raise exception 'Not authorised to adjust this product';
  end if;

  if public.is_admin() and not public.admin_has_permission('inventory_update') then
    raise exception 'Inventory update permission required';
  end if;

  -- Optional idempotency key: retries with the same reference do not deduct twice.
  if p_reference is not null then
    insert into public.stock_movement_requests (reference, product_id, quantity, created_by)
    values (p_reference, p_product_id, p_quantity, auth.uid())
    on conflict (reference) do nothing;
    v_claimed := found;
    if not v_claimed then
      return v_product;
    end if;
  end if;

  v_new := greatest(0, v_product.stock_quantity - p_quantity);

  update public.products
  set stock_quantity = v_new,
      is_available = case when v_new <= 0 then false else is_available end,
      updated_at = timezone('utc', now())
  where id = p_product_id
  returning * into v_product;

  insert into public.stock_history
    (shop_id, product_id, change_type, quantity_delta, previous_stock, new_stock, reason, actor_id)
  values
    (v_product.shop_id, v_product.id, 'manual_adjustment', -p_quantity,
     v_new + p_quantity, v_new, coalesce(p_reference, 'Admin stock adjustment'), auth.uid());

  if v_new <= v_product.low_stock_threshold then
    select owner_id into v_owner from public.shops where id = v_product.shop_id;
    insert into public.notifications (user_id, shop_id, type, title, message, audience)
    values (v_owner, v_product.shop_id, 'system', 'Low stock alert',
      v_product.name || ' is down to ' || v_new || ' ' || v_product.stock_unit || '.', 'shop_owner');
  end if;

  return v_product;
end;
$$;

create or replace function public.set_product_emergency_out_of_stock(
  p_product_id uuid,
  p_enabled boolean,
  p_reason text default null
)
returns public.products
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
begin
  select * into v_product from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found';
  end if;

  if not public.is_admin() and not public.owns_shop(v_product.shop_id) then
    raise exception 'Not authorised to override this product';
  end if;
  if public.is_admin() and not public.admin_has_permission('inventory_update') then
    raise exception 'Inventory update permission required';
  end if;

  update public.products
  set emergency_out_of_stock = coalesce(p_enabled, false),
      emergency_reason = case when p_enabled then p_reason else null end,
      emergency_set_at = case when p_enabled then timezone('utc', now()) else null end,
      emergency_set_by = case when p_enabled then auth.uid() else null end,
      is_available = case when p_enabled then false else is_available end,
      updated_at = timezone('utc', now())
  where id = p_product_id
  returning * into v_product;

  insert into public.audit_logs (user_id, user_role, action, entity, entity_id, details)
  values (
    auth.uid(),
    coalesce(public.admin_role_of(), 'system'),
    case when p_enabled then 'emergency_out_of_stock' else 'emergency_restore' end,
    'products',
    p_product_id::text,
    jsonb_build_object('reason', p_reason)
  );

  return v_product;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. HYPERLOCAL DISPATCH
-- ----------------------------------------------------------------------------
create table if not exists public.order_dispatch_candidates (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  delivery_boy_id uuid not null references public.profiles(id) on delete cascade,
  delivery_profile_id uuid references public.delivery_profiles(id) on delete set null,
  rank integer not null,
  distance_km numeric(8, 2) not null,
  status text not null default 'alerted',
  alerted_at timestamp with time zone not null default timezone('utc', now()),
  responded_at timestamp with time zone,
  unique (order_id, delivery_boy_id)
);

create index if not exists idx_dispatch_candidates_order
  on public.order_dispatch_candidates(order_id, rank);

alter table public.order_dispatch_candidates enable row level security;

drop policy if exists "dispatch_candidates_admin_read" on public.order_dispatch_candidates;
create policy "dispatch_candidates_admin_read"
  on public.order_dispatch_candidates for select
  using (public.is_admin() and public.admin_has_permission('orders_read'));

drop policy if exists "dispatch_candidates_rider_read" on public.order_dispatch_candidates;
create policy "dispatch_candidates_rider_read"
  on public.order_dispatch_candidates for select
  using (delivery_boy_id = auth.uid());

drop policy if exists "dispatch_candidates_admin_write" on public.order_dispatch_candidates;
create policy "dispatch_candidates_admin_write"
  on public.order_dispatch_candidates for all
  using (public.is_admin() and public.admin_has_permission('dispatch_manage'))
  with check (public.is_admin() and public.admin_has_permission('dispatch_manage'));

create or replace function public.nearest_available_partners(
  p_order_id uuid,
  p_limit integer default 3,
  p_radius_km numeric default 3.0
)
returns table (
  delivery_profile_id uuid,
  delivery_user_id uuid,
  full_name text,
  phone text,
  vehicle_number text,
  battery_percent integer,
  active_orders integer,
  distance_km numeric,
  rank integer
)
language sql
stable
security definer
set search_path = public
as $$
  with target as (
    select o.id, s.latitude as shop_lat, s.longitude as shop_lng
    from public.orders o
    left join public.shops s on s.id = o.shop_id
    where o.id = p_order_id
  )
  select
    d.id,
    d.user_id,
    d.full_name,
    d.phone,
    d.vehicle_number,
    coalesce(d.battery_percent, 100),
    coalesce(d.current_orders_count, 0),
    public.haversine_km(d.current_latitude, d.current_longitude, t.shop_lat, t.shop_lng),
    row_number() over (
      order by public.haversine_km(d.current_latitude, d.current_longitude, t.shop_lat, t.shop_lng)
    )::integer
  from public.delivery_profiles d
  cross join target t
  where d.is_approved
    and (d.is_online or d.status = 'available')
    and coalesce(d.current_orders_count, 0) = 0
    and d.current_latitude is not null
    and d.current_longitude is not null
    and t.shop_lat is not null
    and t.shop_lng is not null
    and public.haversine_km(d.current_latitude, d.current_longitude, t.shop_lat, t.shop_lng) <= p_radius_km
  order by public.haversine_km(d.current_latitude, d.current_longitude, t.shop_lat, t.shop_lng)
  limit greatest(1, least(coalesce(p_limit, 3), 10));
$$;

create or replace function public.dispatch_order_to_nearest_partners(p_order_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  insert into public.order_dispatch_candidates
    (order_id, delivery_boy_id, delivery_profile_id, rank, distance_km)
  select
    p_order_id, n.delivery_user_id, n.delivery_profile_id, n.rank, n.distance_km
  from public.nearest_available_partners(p_order_id, 3, 3.0) n
  on conflict (order_id, delivery_boy_id) do update
    set rank = excluded.rank,
        distance_km = excluded.distance_km;

  get diagnostics v_count = row_count;

  insert into public.notifications (user_id, order_id, type, title, message, audience)
  select
    c.delivery_boy_id,
    c.order_id,
    'delivery_dispatch',
    'Nearby delivery available',
    'A new order is ready for pickup ' || c.distance_km || ' km away.',
    'delivery'
  from public.order_dispatch_candidates c
  where c.order_id = p_order_id
    and c.status = 'alerted'
    and not exists (
      select 1 from public.notifications n
      where n.user_id = c.delivery_boy_id
        and n.order_id = c.order_id
        and n.type = 'delivery_dispatch'
    );

  update public.orders
  set dispatch_status = case when v_count > 0 then 'alerted' else 'no_partners' end,
      updated_at = timezone('utc', now())
  where id = p_order_id;

  return v_count;
end;
$$;

create or replace function public.auto_dispatch_on_preparing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.order_status::text = 'preparing'
     and old.order_status::text is distinct from 'preparing'
     and new.delivery_boy_id is null then
    perform public.dispatch_order_to_nearest_partners(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists orders_auto_dispatch on public.orders;
create trigger orders_auto_dispatch
  after update of order_status on public.orders
  for each row execute function public.auto_dispatch_on_preparing();

-- ----------------------------------------------------------------------------
-- 6. SUPPORT TICKETS (synced from complaints for backwards compatibility)
-- ----------------------------------------------------------------------------
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid unique references public.complaints(id) on delete set null,
  order_id uuid references public.orders(id) on delete set null,
  customer_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  issue_type text not null,
  description text not null,
  status text not null default 'open',
  priority text not null default 'medium',
  assigned_to uuid references public.profiles(id) on delete set null,
  admin_notes text,
  resolution text,
  resolved_at timestamp with time zone,
  created_at timestamp with time zone not null default timezone('utc', now()),
  updated_at timestamp with time zone not null default timezone('utc', now())
);

create index if not exists idx_support_tickets_status
  on public.support_tickets(status, priority, created_at desc);

create table if not exists public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.profiles(id) on delete cascade,
  customer_phone text,
  note text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone not null default timezone('utc', now())
);

create index if not exists idx_customer_notes_customer
  on public.customer_notes(customer_id, created_at desc);

create or replace function public.sync_complaint_to_support_ticket()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.support_tickets
      (complaint_id, order_id, customer_name, customer_phone, issue_type, description, status)
    values
      (new.id, new.order_id, new.customer_name, new.customer_phone, new.issue_type, new.description,
       case when new.status = 'open' then 'open' else new.status end)
    on conflict (complaint_id) do update
      set description = excluded.description,
          status = excluded.status,
          updated_at = timezone('utc', now());
  elsif tg_op = 'UPDATE' then
    update public.support_tickets
    set status = case when new.status = 'open' then 'open' else new.status end,
        resolution = new.resolution,
        resolved_at = case when new.status = 'resolved' then timezone('utc', now()) else resolved_at end,
        updated_at = timezone('utc', now())
    where complaint_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists complaints_sync_support_ticket on public.complaints;
create trigger complaints_sync_support_ticket
  after insert or update on public.complaints
  for each row execute function public.sync_complaint_to_support_ticket();

insert into public.support_tickets
  (complaint_id, order_id, customer_name, customer_phone, issue_type, description, status, created_at)
select
  c.id, c.order_id, c.customer_name, c.customer_phone, c.issue_type, c.description,
  case when c.status = 'open' then 'open' else c.status end,
  c.created_at
from public.complaints c
on conflict (complaint_id) do nothing;

alter table public.support_tickets enable row level security;
alter table public.customer_notes enable row level security;

drop policy if exists "support_tickets_admin_read" on public.support_tickets;
create policy "support_tickets_admin_read"
  on public.support_tickets for select
  using (public.is_admin() and public.admin_has_permission('support_read'));

drop policy if exists "support_tickets_customer_read" on public.support_tickets;
create policy "support_tickets_customer_read"
  on public.support_tickets for select
  using (customer_id = auth.uid());

drop policy if exists "support_tickets_admin_write" on public.support_tickets;
create policy "support_tickets_admin_write"
  on public.support_tickets for all
  using (public.is_admin() and public.admin_has_permission('support_manage'))
  with check (public.is_admin() and public.admin_has_permission('support_manage'));

drop policy if exists "customer_notes_admin" on public.customer_notes;
create policy "customer_notes_admin"
  on public.customer_notes for all
  using (public.is_admin() and public.admin_has_permission('support_read'))
  with check (public.is_admin() and public.admin_has_permission('support_manage'));

-- ----------------------------------------------------------------------------
-- 7. REFUNDS, PAYOUT HOLDS AND PLATFORM LEDGER
-- ----------------------------------------------------------------------------
create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  shop_id uuid references public.shops(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null default auth.uid(),
  kind text not null default 'refund' check (kind in ('refund', 'dispute')),
  amount numeric(10, 2) not null check (amount > 0),
  reason text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'processed')),
  admin_note text,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamp with time zone,
  created_at timestamp with time zone not null default timezone('utc', now()),
  updated_at timestamp with time zone not null default timezone('utc', now())
);

create index if not exists idx_refunds_shop_status
  on public.refunds(shop_id, status, created_at desc);

create table if not exists public.payout_holds (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null unique references public.shops(id) on delete cascade,
  amount numeric(10, 2) not null default 0,
  reason text not null default 'Pending refunds/disputes',
  source text not null default 'auto',
  status text not null default 'active',
  created_at timestamp with time zone not null default timezone('utc', now()),
  updated_at timestamp with time zone not null default timezone('utc', now())
);

create table if not exists public.platform_ledger (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  shop_id uuid references public.shops(id) on delete set null,
  delivery_boy_id uuid references public.profiles(id) on delete set null,
  items_total numeric(10, 2) not null default 0,
  delivery_fee numeric(10, 2) not null default 0,
  tax_amount numeric(10, 2) not null default 0,
  discount_amount numeric(10, 2) not null default 0,
  gross_amount numeric(10, 2) not null default 0,
  platform_commission numeric(10, 2) not null default 0,
  shop_net_payout numeric(10, 2) not null default 0,
  rider_payout numeric(10, 2) not null default 0,
  platform_margin numeric(10, 2) not null default 0,
  currency text not null default 'INR',
  status text not null default 'posted',
  exported_at timestamp with time zone,
  created_at timestamp with time zone not null default timezone('utc', now())
);

create index if not exists idx_platform_ledger_shop
  on public.platform_ledger(shop_id, created_at desc);

create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.platform_ledger(id) on delete cascade,
  account_code text not null,
  party_type text not null,
  party_id uuid,
  debit numeric(10, 2) not null default 0,
  credit numeric(10, 2) not null default 0,
  created_at timestamp with time zone not null default timezone('utc', now())
);

create index if not exists idx_ledger_entries_ledger
  on public.ledger_entries(ledger_id);

create or replace function public.refresh_shop_payout_holds(p_shop_id uuid)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pending numeric := 0;
begin
  select coalesce(sum(amount), 0) into v_pending
  from public.refunds
  where shop_id = p_shop_id
    and status in ('pending', 'approved');

  if v_pending > 500 then
    insert into public.payout_holds (shop_id, amount, reason, source, status)
    values (p_shop_id, v_pending, 'Pending refunds/disputes exceed ₹500', 'auto', 'active')
    on conflict (shop_id) do update
      set amount = excluded.amount,
          reason = excluded.reason,
          status = 'active',
          updated_at = timezone('utc', now());

    update public.payouts
    set status = 'on_hold'
    where shop_id = p_shop_id and status = 'pending';
  else
    update public.payout_holds
    set amount = v_pending,
        status = 'released',
        updated_at = timezone('utc', now())
    where shop_id = p_shop_id and source = 'auto';

    update public.payouts
    set status = 'pending'
    where shop_id = p_shop_id
      and status = 'on_hold'
      and not exists (
        select 1 from public.payout_holds h
        where h.shop_id = p_shop_id and h.status = 'active'
      );
  end if;

  return v_pending;
end;
$$;

create or replace function public.refunds_refresh_payout_hold()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.refresh_shop_payout_holds(
    case when tg_op = 'DELETE' then old.shop_id else new.shop_id end
  );
  return new;
end;
$$;

drop trigger if exists refunds_refresh_holds on public.refunds;
create trigger refunds_refresh_holds
  after insert or update of status, amount on public.refunds
  for each row execute function public.refunds_refresh_payout_hold();

create or replace function public.post_order_ledger(p_order_id uuid)
returns public.platform_ledger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_shop public.shops%rowtype;
  v_items numeric;
  v_delivery numeric;
  v_tax numeric;
  v_discount numeric;
  v_gross numeric;
  v_rate numeric;
  v_commission numeric;
  v_shop_net numeric;
  v_incentive numeric;
  v_rider_payout numeric;
  v_margin numeric;
  v_ledger public.platform_ledger%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    raise exception 'Order not found';
  end if;

  select * into v_shop from public.shops where id = v_order.shop_id;

  select coalesce(sum(subtotal), 0) into v_items
  from public.order_items where order_id = p_order_id;

  v_delivery := coalesce(v_order.delivery_fee, 0);
  v_tax := coalesce(v_order.tax_amount, 0);
  v_discount := coalesce(v_order.discount_amount, 0);
  v_gross := coalesce(v_order.gross_amount, v_order.total_amount, 0);

  if coalesce(v_order.items_total, 0) > 0 then
    v_items := v_order.items_total;
  elsif v_items = 0 then
    v_items := greatest(0, v_gross - v_delivery - v_tax + v_discount);
  end if;

  v_rate := coalesce(v_shop.commission_rate, 15);
  v_commission := round((v_items * v_rate / 100)::numeric, 2);
  v_shop_net := round(v_items - v_commission, 2);
  v_incentive := coalesce(v_order.platform_distance_incentive, 0);
  v_rider_payout := round(v_delivery + v_incentive, 2);
  v_margin := round(v_gross - v_shop_net - v_rider_payout, 2);

  insert into public.platform_ledger
    (order_id, shop_id, delivery_boy_id, items_total, delivery_fee, tax_amount,
     discount_amount, gross_amount, platform_commission, shop_net_payout,
     rider_payout, platform_margin)
  values
    (p_order_id, v_order.shop_id, v_order.delivery_boy_id, v_items, v_delivery,
     v_tax, v_discount, v_gross, v_commission, v_shop_net, v_rider_payout, v_margin)
  on conflict (order_id) do update
    set items_total = excluded.items_total,
        delivery_fee = excluded.delivery_fee,
        tax_amount = excluded.tax_amount,
        discount_amount = excluded.discount_amount,
        gross_amount = excluded.gross_amount,
        platform_commission = excluded.platform_commission,
        shop_net_payout = excluded.shop_net_payout,
        rider_payout = excluded.rider_payout,
        platform_margin = excluded.platform_margin
  returning * into v_ledger;

  delete from public.ledger_entries where ledger_id = v_ledger.id;

  insert into public.ledger_entries
    (ledger_id, account_code, party_type, party_id, debit, credit)
  values
    (v_ledger.id, 'customer_receivable', 'customer', null, v_gross, 0),
    (v_ledger.id, 'shop_payable', 'shop', v_order.shop_id, 0, v_shop_net),
    (v_ledger.id, 'rider_payable', 'delivery', v_order.delivery_boy_id, 0, v_rider_payout),
    (v_ledger.id, 'platform_revenue', 'platform', null, 0, v_margin);

  update public.orders
  set items_total = v_items,
      gross_amount = v_gross,
      commission_amount = v_commission,
      net_amount = v_shop_net,
      rider_payout_amount = v_rider_payout,
      ledger_posted_at = timezone('utc', now())
  where id = p_order_id;

  return v_ledger;
end;
$$;

create or replace function public.post_order_ledger_on_completion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.order_status::text in ('delivered', 'completed')
     and old.order_status::text is distinct from new.order_status::text then
    perform public.post_order_ledger(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists orders_post_ledger on public.orders;
create trigger orders_post_ledger
  after update of order_status on public.orders
  for each row execute function public.post_order_ledger_on_completion();

create or replace function public.admin_post_order_ledger(p_order_id uuid)
returns public.platform_ledger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() or not public.admin_has_permission('earnings_read') then
    raise exception 'Ledger permission required';
  end if;
  return public.post_order_ledger(p_order_id);
end;
$$;

create or replace function public.approve_refund(p_refund_id uuid, p_admin_note text default null)
returns public.refunds
language plpgsql
security definer
set search_path = public
as $$
declare
  v_refund public.refunds%rowtype;
  v_limit numeric;
begin
  if not public.is_admin() or not public.admin_has_permission('refund_approve') then
    raise exception 'Refund approval permission required';
  end if;

  select * into v_refund from public.refunds where id = p_refund_id for update;
  if not found then
    raise exception 'Refund not found';
  end if;

  v_limit := public.admin_refund_limit();
  if v_limit is not null and v_refund.amount > v_limit then
    raise exception 'Refund exceeds your approval limit of ₹%', v_limit;
  end if;

  update public.refunds
  set status = 'approved',
      admin_note = p_admin_note,
      approved_by = auth.uid(),
      approved_at = timezone('utc', now()),
      updated_at = timezone('utc', now())
  where id = p_refund_id
  returning * into v_refund;

  perform public.refresh_shop_payout_holds(v_refund.shop_id);

  insert into public.audit_logs (user_id, user_role, action, entity, entity_id, details)
  values (
    auth.uid(), coalesce(public.admin_role_of(), 'admin'), 'approve_refund', 'refunds',
    p_refund_id::text, jsonb_build_object('amount', v_refund.amount, 'shop_id', v_refund.shop_id)
  );

  return v_refund;
end;
$$;

create or replace function public.release_payout(p_payout_id uuid, p_override boolean default false)
returns public.payouts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payout public.payouts%rowtype;
  v_pending numeric;
begin
  if not public.is_admin() or not public.admin_has_permission('payout_release') then
    raise exception 'Payout release permission required';
  end if;

  select * into v_payout from public.payouts where id = p_payout_id for update;
  if not found then
    raise exception 'Payout not found';
  end if;

  select coalesce(sum(amount), 0) into v_pending
  from public.refunds
  where shop_id = v_payout.shop_id and status in ('pending', 'approved');

  if v_pending > 500 and not (p_override and public.admin_role_of() = 'super_admin') then
    raise exception 'Payout is on hold: pending refunds/disputes total ₹%', v_pending;
  end if;

  update public.payouts
  set status = 'paid', paid_at = timezone('utc', now())
  where id = p_payout_id
  returning * into v_payout;

  insert into public.audit_logs (user_id, user_role, action, entity, entity_id, details)
  values (
    auth.uid(), coalesce(public.admin_role_of(), 'admin'), 'release_payout', 'payouts',
    p_payout_id::text, jsonb_build_object('amount', v_payout.net_amount, 'override', p_override)
  );

  return v_payout;
end;
$$;

create or replace function public.admin_set_role(
  p_profile_id uuid,
  p_admin_role text,
  p_permissions jsonb default '{}'::jsonb
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
begin
  if public.admin_role_of() is distinct from 'super_admin' then
    raise exception 'Only a super administrator can change admin roles';
  end if;
  if p_admin_role is not null and p_admin_role not in ('super_admin', 'operations_manager', 'support_executive') then
    raise exception 'Invalid admin role';
  end if;

  update public.profiles
  set role = 'admin',
      admin_role = coalesce(p_admin_role, 'support_executive'),
      admin_permissions = coalesce(p_permissions, '{}'::jsonb)
  where id = p_profile_id
  returning * into v_profile;

  if not found then
    raise exception 'Profile not found';
  end if;

  insert into public.audit_logs (user_id, user_role, action, entity, entity_id, details)
  values (
    auth.uid(), 'super_admin', 'set_admin_role', 'profiles', p_profile_id::text,
    jsonb_build_object('admin_role', p_admin_role, 'permissions', p_permissions)
  );

  return v_profile;
end;
$$;

alter table public.refunds enable row level security;
alter table public.payout_holds enable row level security;
alter table public.platform_ledger enable row level security;
alter table public.ledger_entries enable row level security;

drop policy if exists "refunds_admin_read" on public.refunds;
create policy "refunds_admin_read"
  on public.refunds for select
  using (public.is_admin() and public.admin_has_permission('support_read'));

drop policy if exists "refunds_customer_read" on public.refunds;
create policy "refunds_customer_read"
  on public.refunds for select
  using (user_id = auth.uid());

drop policy if exists "refunds_customer_insert" on public.refunds;
create policy "refunds_customer_insert"
  on public.refunds for insert
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "refunds_admin_update" on public.refunds;
create policy "refunds_admin_update"
  on public.refunds for update
  using (public.is_admin() and public.admin_has_permission('refund_approve'))
  with check (public.is_admin() and public.admin_has_permission('refund_approve'));

drop policy if exists "payout_holds_admin_read" on public.payout_holds;
create policy "payout_holds_admin_read"
  on public.payout_holds for select
  using (public.is_admin() and public.admin_has_permission('earnings_read'));

drop policy if exists "payout_holds_owner_read" on public.payout_holds;
create policy "payout_holds_owner_read"
  on public.payout_holds for select
  using (public.owns_shop(shop_id));

drop policy if exists "payout_holds_admin_write" on public.payout_holds;
create policy "payout_holds_admin_write"
  on public.payout_holds for all
  using (public.is_admin() and public.admin_has_permission('payout_release'))
  with check (public.is_admin() and public.admin_has_permission('payout_release'));

drop policy if exists "platform_ledger_admin_read" on public.platform_ledger;
create policy "platform_ledger_admin_read"
  on public.platform_ledger for select
  using (public.is_admin() and public.admin_has_permission('earnings_read'));

drop policy if exists "platform_ledger_admin_write" on public.platform_ledger;
create policy "platform_ledger_admin_write"
  on public.platform_ledger for all
  using (public.is_admin() and public.admin_has_permission('payout_release'))
  with check (public.is_admin() and public.admin_has_permission('payout_release'));

drop policy if exists "ledger_entries_admin_read" on public.ledger_entries;
create policy "ledger_entries_admin_read"
  on public.ledger_entries for select
  using (public.is_admin() and public.admin_has_permission('earnings_read'));

drop policy if exists "ledger_entries_admin_write" on public.ledger_entries;
create policy "ledger_entries_admin_write"
  on public.ledger_entries for all
  using (public.is_admin() and public.admin_has_permission('payout_release'))
  with check (public.is_admin() and public.admin_has_permission('payout_release'));

-- Harden the legacy permissive payout mutation policy.
drop policy if exists "Payouts managed by admin" on public.payouts;
drop policy if exists "Payouts managed by admins" on public.payouts;
create policy "Payouts managed by admins"
  on public.payouts for all
  using (public.is_admin() and public.admin_has_permission('payout_release'))
  with check (public.is_admin() and public.admin_has_permission('payout_release'));

-- ----------------------------------------------------------------------------
-- 8. APP SETTINGS (static cache source, 15-minute client TTL)
-- ----------------------------------------------------------------------------
create table if not exists public.app_settings (
  id text primary key default 'main',
  settings jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamp with time zone not null default timezone('utc', now())
);

insert into public.app_settings (id, settings)
values ('main', jsonb_build_object(
  'platformCommission', 15,
  'deliveryFee', 40,
  'gstRate', 5,
  'operatingMode', 'live',
  'deliveryZoneKm', 5,
  'dispatchRadiusKm', 3
))
on conflict (id) do nothing;

alter table public.app_settings enable row level security;

drop policy if exists "app_settings_public_read" on public.app_settings;
create policy "app_settings_public_read"
  on public.app_settings for select using (true);

drop policy if exists "app_settings_admin_write" on public.app_settings;
create policy "app_settings_admin_write"
  on public.app_settings for all
  using (public.is_admin() and public.admin_has_permission('settings_edit'))
  with check (public.is_admin() and public.admin_has_permission('settings_edit'));

-- ----------------------------------------------------------------------------
-- 9. EXECUTE GRANTS
-- ----------------------------------------------------------------------------
revoke all on function public.post_order_ledger(uuid) from public, anon, authenticated;
revoke all on function public.dispatch_order_to_nearest_partners(uuid) from public, anon, authenticated;
revoke all on function public.refresh_shop_payout_holds(uuid) from public, anon, authenticated;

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

grant execute on function public.haversine_km(numeric, numeric, numeric, numeric) to anon, authenticated, service_role;
grant execute on function public.admin_has_permission(text) to authenticated, service_role;
grant execute on function public.admin_role_of() to authenticated, service_role;
grant execute on function public.admin_refund_limit() to authenticated, service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.decrement_product_stock(uuid, integer, text) to authenticated, service_role;
grant execute on function public.set_product_emergency_out_of_stock(uuid, boolean, text) to authenticated, service_role;
grant execute on function public.nearest_available_partners(uuid, integer, numeric) to authenticated, service_role;
grant execute on function public.admin_post_order_ledger(uuid) to authenticated, service_role;
grant execute on function public.approve_refund(uuid, text) to authenticated, service_role;
grant execute on function public.release_payout(uuid, boolean) to authenticated, service_role;
grant execute on function public.admin_set_role(uuid, text, jsonb) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 10. REALTIME PUBLICATION
-- ----------------------------------------------------------------------------
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'orders', 'delivery_profiles', 'support_tickets', 'customer_notes',
    'order_dispatch_candidates', 'platform_ledger', 'refunds', 'payout_holds',
    'app_settings'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end $$;
