-- HealthyHub - Shop owner subscriptions, offers, payout accounts and categories
-- Additive and idempotent. Reuses existing shops/products/orders/notifications.

-- ---------------------------------------------------------------------------
-- 1. Secure payout account (kept off public shops rows)
-- ---------------------------------------------------------------------------
create table if not exists public.shop_payout_accounts (
  shop_id uuid primary key references public.shops(id) on delete cascade,
  account_holder_name text,
  bank_name text,
  account_number text,
  ifsc_code text,
  upi_id text,
  updated_at timestamp with time zone not null default now(),
  created_at timestamp with time zone not null default now()
);

alter table public.shop_payout_accounts enable row level security;

drop policy if exists "shop_payout_accounts_owner" on public.shop_payout_accounts;
create policy "shop_payout_accounts_owner" on public.shop_payout_accounts
  for all using (public.owns_shop(shop_id) or public.is_admin())
  with check (public.owns_shop(shop_id) or public.is_admin());

-- ---------------------------------------------------------------------------
-- 2. Shop product categories
-- ---------------------------------------------------------------------------
create table if not exists public.product_categories (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  unique (shop_id, slug)
);

alter table public.product_categories enable row level security;

drop policy if exists "product_categories_public_read" on public.product_categories;
create policy "product_categories_public_read" on public.product_categories
  for select using (
    public.owns_shop(shop_id)
    or public.is_admin()
    or (
      is_active = true
      and exists (
        select 1 from public.shops s
        where s.id = product_categories.shop_id and s.status = 'approved'::shop_status
      )
    )
  );

drop policy if exists "product_categories_owner_write" on public.product_categories;
create policy "product_categories_owner_write" on public.product_categories
  for all using (public.owns_shop(shop_id) or public.is_admin())
  with check (public.owns_shop(shop_id) or public.is_admin());

-- ---------------------------------------------------------------------------
-- 3. Subscription plans owned by each shop
-- ---------------------------------------------------------------------------
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  description text,
  price numeric(10, 2) not null check (price >= 0),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('daily', 'weekly', 'monthly', 'custom')),
  duration_days integer not null check (duration_days between 1 and 365),
  deliveries_per_day integer not null default 1 check (deliveries_per_day between 1 and 6),
  daily_quantity integer not null default 1 check (daily_quantity between 1 and 100),
  total_deliveries integer,
  products jsonb not null default '[]'::jsonb,
  meals jsonb not null default '[]'::jsonb,
  delivery_slots text[] not null default '{}'::text[],
  customization_options jsonb not null default '[]'::jsonb,
  benefits text[] not null default '{}'::text[],
  discount_percent numeric(5, 2) not null default 0 check (discount_percent between 0 and 100),
  max_subscribers integer check (max_subscribers is null or max_subscribers > 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

alter table public.subscription_plans enable row level security;

drop policy if exists "subscription_plans_public_read" on public.subscription_plans;
create policy "subscription_plans_public_read" on public.subscription_plans
  for select using (
    public.owns_shop(shop_id)
    or public.is_admin()
    or (
      is_active = true
      and exists (
        select 1 from public.shops s
        where s.id = subscription_plans.shop_id and s.status = 'approved'::shop_status
      )
    )
  );

drop policy if exists "subscription_plans_owner_write" on public.subscription_plans;
create policy "subscription_plans_owner_write" on public.subscription_plans
  for all using (public.owns_shop(shop_id) or public.is_admin())
  with check (public.owns_shop(shop_id) or public.is_admin());

-- ---------------------------------------------------------------------------
-- 4. Customer subscriptions
-- ---------------------------------------------------------------------------
create table if not exists public.customer_subscriptions (
  id uuid primary key default gen_random_uuid(),
  subscription_number text not null unique,
  shop_id uuid not null references public.shops(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  customer_id uuid,
  customer_name text not null,
  customer_phone text not null,
  delivery_address text not null,
  delivery_slot text,
  plan_name text not null,
  plan_price numeric(10, 2) not null check (plan_price >= 0),
  quantity integer not null default 1 check (quantity between 1 and 100),
  start_date date not null,
  end_date date not null,
  status text not null default 'active' check (status in ('active', 'paused', 'cancelled', 'expired', 'pending')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  remaining_deliveries integer not null default 0,
  next_delivery_date date,
  customization jsonb not null default '{}'::jsonb,
  paused_at timestamp with time zone,
  cancelled_at timestamp with time zone,
  cancellation_reason text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

alter table public.customer_subscriptions enable row level security;

drop policy if exists "customer_subscriptions_read" on public.customer_subscriptions;
create policy "customer_subscriptions_read" on public.customer_subscriptions
  for select using (
    public.owns_shop(shop_id)
    or public.is_admin()
    or customer_id = auth.uid()
    or (
      customer_phone is not null
      and customer_phone = (select p.phone from public.profiles p where p.id = auth.uid())
    )
  );

drop policy if exists "customer_subscriptions_owner_write" on public.customer_subscriptions;
create policy "customer_subscriptions_owner_write" on public.customer_subscriptions
  for all using (public.owns_shop(shop_id) or public.is_admin())
  with check (public.owns_shop(shop_id) or public.is_admin());

drop policy if exists "customer_subscriptions_customer_update" on public.customer_subscriptions;
create policy "customer_subscriptions_customer_update" on public.customer_subscriptions
  for update using (
    customer_id = auth.uid()
    or (
      customer_phone is not null
      and customer_phone = (select p.phone from public.profiles p where p.id = auth.uid())
    )
  )
  with check (
    customer_id = auth.uid()
    or (
      customer_phone is not null
      and customer_phone = (select p.phone from public.profiles p where p.id = auth.uid())
    )
  );

-- Customers may pause/cancel their own subscription, but must not change price,
-- plan, dates, shop or customer identity.
create or replace function public.protect_customer_subscription_fields()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not public.is_admin() and not public.is_service_role() and not public.owns_shop(old.shop_id) then
    new.id := old.id;
    new.subscription_number := old.subscription_number;
    new.shop_id := old.shop_id;
    new.plan_id := old.plan_id;
    new.customer_id := old.customer_id;
    new.customer_name := old.customer_name;
    new.customer_phone := old.customer_phone;
    new.delivery_address := old.delivery_address;
    new.delivery_slot := old.delivery_slot;
    new.plan_name := old.plan_name;
    new.plan_price := old.plan_price;
    new.quantity := old.quantity;
    new.start_date := old.start_date;
    new.end_date := old.end_date;
    new.remaining_deliveries := old.remaining_deliveries;
    new.next_delivery_date := old.next_delivery_date;
    new.customization := old.customization;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$function$;

drop trigger if exists customer_subscriptions_protect_fields on public.customer_subscriptions;
create trigger customer_subscriptions_protect_fields
  before update on public.customer_subscriptions
  for each row execute function public.protect_customer_subscription_fields();

-- ---------------------------------------------------------------------------
-- 5. Subscription payments
-- ---------------------------------------------------------------------------
create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.customer_subscriptions(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_id uuid,
  amount numeric(10, 2) not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
  payment_method text not null default 'pending',
  reference text,
  paid_at timestamp with time zone,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

alter table public.subscription_payments enable row level security;

drop policy if exists "subscription_payments_read" on public.subscription_payments;
create policy "subscription_payments_read" on public.subscription_payments
  for select using (
    public.owns_shop(shop_id)
    or public.is_admin()
    or customer_id = auth.uid()
    or exists (
      select 1 from public.customer_subscriptions cs
      where cs.id = subscription_payments.subscription_id
        and (
          cs.customer_id = auth.uid()
          or cs.customer_phone = (select p.phone from public.profiles p where p.id = auth.uid())
        )
    )
  );

drop policy if exists "subscription_payments_owner_write" on public.subscription_payments;
create policy "subscription_payments_owner_write" on public.subscription_payments
  for all using (public.owns_shop(shop_id) or public.is_admin())
  with check (public.owns_shop(shop_id) or public.is_admin());

-- ---------------------------------------------------------------------------
-- 6. Subscription deliveries (one row per scheduled delivery)
-- ---------------------------------------------------------------------------
create table if not exists public.subscription_deliveries (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.customer_subscriptions(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_id uuid,
  scheduled_date date not null,
  delivery_sequence integer not null default 1 check (delivery_sequence between 1 and 12),
  delivery_slot text,
  delivery_address text not null,
  items jsonb not null default '[]'::jsonb,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'preparing', 'ready_for_pickup', 'delivery_assigned', 'picked_up', 'out_for_delivery', 'delivered', 'skipped', 'cancelled')),
  delivery_boy_id uuid,
  prepared_at timestamp with time zone,
  ready_at timestamp with time zone,
  assigned_at timestamp with time zone,
  picked_up_at timestamp with time zone,
  delivered_at timestamp with time zone,
  notes text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint subscription_deliveries_day_seq_key unique (subscription_id, scheduled_date, delivery_sequence)
);

alter table public.subscription_deliveries enable row level security;

drop policy if exists "subscription_deliveries_read" on public.subscription_deliveries;
create policy "subscription_deliveries_read" on public.subscription_deliveries
  for select using (
    public.owns_shop(shop_id)
    or public.is_admin()
    or customer_id = auth.uid()
    or delivery_boy_id = auth.uid()
    or exists (
      select 1 from public.customer_subscriptions cs
      where cs.id = subscription_deliveries.subscription_id
        and cs.customer_phone = (select p.phone from public.profiles p where p.id = auth.uid())
    )
  );

drop policy if exists "subscription_deliveries_owner_write" on public.subscription_deliveries;
create policy "subscription_deliveries_owner_write" on public.subscription_deliveries
  for all using (public.owns_shop(shop_id) or public.is_admin())
  with check (public.owns_shop(shop_id) or public.is_admin());

drop policy if exists "subscription_deliveries_rider_update" on public.subscription_deliveries;
create policy "subscription_deliveries_rider_update" on public.subscription_deliveries
  for update using (delivery_boy_id = auth.uid() or public.is_admin())
  with check (delivery_boy_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------
-- 7. Shop offers and coupon codes
-- ---------------------------------------------------------------------------
create table if not exists public.shop_offers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  title text not null,
  description text,
  code text,
  discount_type text not null default 'percentage' check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(10, 2) not null check (discount_value > 0),
  min_order_amount numeric(10, 2) not null default 0 check (min_order_amount >= 0),
  applies_to text not null default 'all' check (applies_to in ('all', 'products', 'subscription', 'first_order')),
  product_ids uuid[] not null default '{}'::uuid[],
  starts_at timestamp with time zone,
  ends_at timestamp with time zone,
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  used_count integer not null default 0,
  is_active boolean not null default true,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create unique index if not exists shop_offers_shop_code_unique
  on public.shop_offers (shop_id, lower(code))
  where code is not null;

alter table public.shop_offers enable row level security;

drop policy if exists "shop_offers_public_read" on public.shop_offers;
create policy "shop_offers_public_read" on public.shop_offers
  for select using (
    public.owns_shop(shop_id)
    or public.is_admin()
    or (
      is_active = true
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at >= now())
      and exists (
        select 1 from public.shops s
        where s.id = shop_offers.shop_id and s.status = 'approved'::shop_status
      )
    )
  );

drop policy if exists "shop_offers_owner_write" on public.shop_offers;
create policy "shop_offers_owner_write" on public.shop_offers
  for all using (public.owns_shop(shop_id) or public.is_admin())
  with check (public.owns_shop(shop_id) or public.is_admin());

-- ---------------------------------------------------------------------------
-- 8. Indexes for shop-scoped listing and dashboards
-- ---------------------------------------------------------------------------
create index if not exists product_categories_shop_order_idx
  on public.product_categories (shop_id, sort_order);
create index if not exists subscription_plans_shop_active_idx
  on public.subscription_plans (shop_id, is_active);
create index if not exists customer_subscriptions_shop_status_idx
  on public.customer_subscriptions (shop_id, status);
create index if not exists customer_subscriptions_customer_idx
  on public.customer_subscriptions (customer_id, status);
create index if not exists customer_subscriptions_next_delivery_idx
  on public.customer_subscriptions (next_delivery_date);
create index if not exists customer_subscriptions_phone_idx
  on public.customer_subscriptions (customer_phone);
create index if not exists subscription_payments_shop_created_idx
  on public.subscription_payments (shop_id, created_at desc);
create index if not exists subscription_payments_subscription_idx
  on public.subscription_payments (subscription_id);
create index if not exists subscription_deliveries_shop_date_idx
  on public.subscription_deliveries (shop_id, scheduled_date, status);
create index if not exists subscription_deliveries_subscription_date_idx
  on public.subscription_deliveries (subscription_id, scheduled_date);
create index if not exists subscription_deliveries_rider_idx
  on public.subscription_deliveries (delivery_boy_id, status);
create index if not exists shop_offers_shop_active_idx
  on public.shop_offers (shop_id, is_active, starts_at, ends_at);

-- ---------------------------------------------------------------------------
-- 9. Updated-at triggers
-- ---------------------------------------------------------------------------
drop trigger if exists shop_payout_accounts_set_updated_at on public.shop_payout_accounts;
create trigger shop_payout_accounts_set_updated_at
  before update on public.shop_payout_accounts
  for each row execute function public.set_updated_at();

drop trigger if exists product_categories_set_updated_at on public.product_categories;
create trigger product_categories_set_updated_at
  before update on public.product_categories
  for each row execute function public.set_updated_at();

drop trigger if exists subscription_plans_set_updated_at on public.subscription_plans;
create trigger subscription_plans_set_updated_at
  before update on public.subscription_plans
  for each row execute function public.set_updated_at();

drop trigger if exists customer_subscriptions_set_updated_at on public.customer_subscriptions;
create trigger customer_subscriptions_set_updated_at
  before update on public.customer_subscriptions
  for each row execute function public.set_updated_at();

drop trigger if exists subscription_payments_set_updated_at on public.subscription_payments;
create trigger subscription_payments_set_updated_at
  before update on public.subscription_payments
  for each row execute function public.set_updated_at();

drop trigger if exists subscription_deliveries_set_updated_at on public.subscription_deliveries;
create trigger subscription_deliveries_set_updated_at
  before update on public.subscription_deliveries
  for each row execute function public.set_updated_at();

drop trigger if exists shop_offers_set_updated_at on public.shop_offers;
create trigger shop_offers_set_updated_at
  before update on public.shop_offers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 10. Atomic subscription creation (price comes from the plan, not the client)
-- ---------------------------------------------------------------------------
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
  v_item jsonb;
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

-- ---------------------------------------------------------------------------
-- 11. Renewal helper, shared by shop owner and customer actions
-- ---------------------------------------------------------------------------
create or replace function public.renew_customer_subscription(
  p_subscription_id uuid,
  p_start_date date default null
)
returns public.customer_subscriptions
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_sub public.customer_subscriptions%rowtype;
  v_plan public.subscription_plans%rowtype;
  v_start date;
  v_end date;
  v_total integer;
  v_day integer;
  v_seq integer;
  v_allowed boolean;
begin
  select * into v_sub from public.customer_subscriptions where id = p_subscription_id for update;
  if not found then
    raise exception 'Subscription not found';
  end if;

  v_allowed := public.owns_shop(v_sub.shop_id) or public.is_admin()
    or v_sub.customer_id = auth.uid()
    or v_sub.customer_phone = (select p.phone from public.profiles p where p.id = auth.uid());
  if not v_allowed then
    raise exception 'You are not allowed to renew this subscription';
  end if;

  select * into v_plan from public.subscription_plans where id = v_sub.plan_id;
  if not found then
    raise exception 'Subscription plan no longer exists';
  end if;

  v_start := coalesce(p_start_date, greatest(current_date, v_sub.end_date + 1));
  v_end := v_start + v_plan.duration_days - 1;
  v_total := v_plan.duration_days * v_plan.deliveries_per_day;

  update public.customer_subscriptions
  set start_date = case when v_sub.end_date < current_date then v_start else start_date end,
      end_date = v_end,
      status = 'active',
      payment_status = 'pending',
      remaining_deliveries = remaining_deliveries + v_total,
      next_delivery_date = least(coalesce(next_delivery_date, v_start), v_start),
      cancelled_at = null,
      cancellation_reason = null,
      paused_at = null,
      updated_at = now()
  where id = v_sub.id
  returning * into v_sub;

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
    v_sub.customer_id, v_sub.shop_id, 'subscription_renewal', 'Subscription renewed',
    v_sub.plan_name || ' renewed until ' || to_char(v_end, 'DD Mon YYYY') || '.', 'customer'
  );

  return v_sub;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 12. Grants (RLS still enforces row ownership)
-- ---------------------------------------------------------------------------
grant select on public.subscription_plans to anon, authenticated;
grant select on public.product_categories to anon, authenticated;
grant select on public.shop_offers to anon, authenticated;
grant select, insert, update, delete on public.subscription_plans to authenticated;
grant select, insert, update, delete on public.product_categories to authenticated;
grant select, insert, update, delete on public.shop_offers to authenticated;
grant select, insert, update on public.shop_payout_accounts to authenticated;
grant select, insert, update, delete on public.customer_subscriptions to authenticated;
grant select, insert, update on public.subscription_payments to authenticated;
grant select, insert, update on public.subscription_deliveries to authenticated;
grant execute on function public.subscribe_to_plan(uuid, text, text, text, text, date, integer, jsonb) to authenticated;
grant execute on function public.renew_customer_subscription(uuid, date) to authenticated;

revoke all on function public.protect_customer_subscription_fields() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 13. Realtime for shop-scoped subscription and offer changes
-- ---------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.subscription_plans;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.customer_subscriptions;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.subscription_deliveries;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.subscription_payments;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.shop_offers;
exception when duplicate_object then null;
end $$;
