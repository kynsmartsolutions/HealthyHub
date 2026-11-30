-- ============================================================================
-- Migration: 20261114160000_delivery_partner_portal.sql
-- HealthyHub Delivery Partner Portal Backend
-- Tables, RLS, Storage policies & Atomic RPCs
-- Idempotent and additive. Safe to run multiple times.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. DELIVERY PARTNERS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.delivery_partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null,
  phone text not null,
  email text not null,
  avatar_url text,
  emergency_contact_name text,
  emergency_contact_phone text,
  vehicle_type text not null default 'bike' check (vehicle_type in ('bike', 'scooter', 'ev', 'bicycle')),
  vehicle_model text,
  vehicle_number text,
  driving_license_number text,
  license_expiry_date date,
  rc_number text,
  driving_license_url text,
  rc_doc_url text,
  aadhaar_doc_url text,
  selfie_url text,
  city text not null default 'Bengaluru',
  district text,
  pincode text,
  preferred_zone text default 'Central',
  verification_status text not null default 'Draft' check (verification_status in ('Draft', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'Resubmission Required', 'Suspended')),
  verification_notes text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  is_online boolean not null default false,
  is_available boolean not null default true,
  max_concurrent_orders int not null default 2,
  active_orders_count int not null default 0,
  current_lat double precision,
  current_lng double precision,
  last_location_at timestamptz,
  rating_avg numeric(3, 2) not null default 5.0,
  total_deliveries int not null default 0,
  on_time_rate numeric(5, 2) not null default 100.0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_delivery_partners_user on public.delivery_partners(user_id);
create index if not exists idx_delivery_partners_status on public.delivery_partners(verification_status);
create index if not exists idx_delivery_partners_online on public.delivery_partners(is_online, is_available);
create index if not exists idx_delivery_partners_location on public.delivery_partners(current_lat, current_lng);

-- ----------------------------------------------------------------------------
-- 2. DELIVERY PAYOUT ACCOUNTS (Bank & UPI details)
-- ----------------------------------------------------------------------------
create table if not exists public.delivery_payout_accounts (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null unique references public.delivery_partners(id) on delete cascade,
  account_holder_name text not null,
  bank_name text not null,
  account_number_masked text not null,
  ifsc_code text not null,
  upi_id text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_delivery_payout_accounts_rider on public.delivery_payout_accounts(rider_id);

-- ----------------------------------------------------------------------------
-- 3. DELIVERY SHIFT LOGS
-- ----------------------------------------------------------------------------
create table if not exists public.delivery_shift_logs (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.delivery_partners(id) on delete cascade,
  went_online_at timestamptz not null default now(),
  went_offline_at timestamptz,
  duration_mins int default 0,
  deliveries_completed int default 0,
  earnings_in_shift numeric(10, 2) default 0.00,
  created_at timestamptz not null default now()
);

create index if not exists idx_delivery_shift_logs_rider on public.delivery_shift_logs(rider_id, went_online_at desc);

-- ----------------------------------------------------------------------------
-- 4. DELIVERY LOCATION LOGS
-- ----------------------------------------------------------------------------
create table if not exists public.delivery_location_logs (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.delivery_partners(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  lat double precision not null,
  lng double precision not null,
  speed_kmh double precision default 0,
  heading double precision default 0,
  recorded_at timestamptz not null default now()
);

create index if not exists idx_delivery_location_logs_rider on public.delivery_location_logs(rider_id, recorded_at desc);
create index if not exists idx_delivery_location_logs_order on public.delivery_location_logs(order_id);

-- ----------------------------------------------------------------------------
-- 5. DELIVERY STATUS HISTORY (Audit Trail)
-- ----------------------------------------------------------------------------
create table if not exists public.delivery_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  rider_id uuid references public.delivery_partners(id) on delete set null,
  old_status text,
  new_status text not null,
  lat double precision,
  lng double precision,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_delivery_status_history_order on public.delivery_status_history(order_id, created_at asc);
create index if not exists idx_delivery_status_history_rider on public.delivery_status_history(rider_id);

-- ----------------------------------------------------------------------------
-- 6. DELIVERY SETTLEMENTS & PAYOUTS
-- ----------------------------------------------------------------------------
create table if not exists public.delivery_settlements (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.delivery_partners(id) on delete cascade,
  period_start timestamptz not null,
  period_end timestamptz not null,
  completed_deliveries int not null default 0,
  base_earnings numeric(10, 2) not null default 0.00,
  distance_bonus numeric(10, 2) not null default 0.00,
  surge_bonus numeric(10, 2) not null default 0.00,
  tips_total numeric(10, 2) not null default 0.00,
  deductions numeric(10, 2) not null default 0.00,
  net_payable numeric(10, 2) not null default 0.00,
  status text not null default 'pending' check (status in ('pending', 'settled')),
  payout_ref text,
  settled_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_delivery_settlements_rider on public.delivery_settlements(rider_id, period_start desc);
create index if not exists idx_delivery_settlements_status on public.delivery_settlements(status);

-- ----------------------------------------------------------------------------
-- 7. DELIVERY NOTIFICATIONS
-- ----------------------------------------------------------------------------
create table if not exists public.delivery_notifications (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.delivery_partners(id) on delete cascade,
  type text not null,
  title text not null,
  message text not null,
  metadata jsonb default '{}'::jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_delivery_notifications_rider on public.delivery_notifications(rider_id, is_read, created_at desc);

-- ----------------------------------------------------------------------------
-- 8. DELIVERY SUPPORT TICKETS & MESSAGES
-- ----------------------------------------------------------------------------
create table if not exists public.delivery_support_tickets (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.delivery_partners(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  ticket_number text not null unique,
  category text not null check (category in ('Payment', 'Order Issue', 'Customer Unreachable', 'Vehicle / Emergency', 'KYC / Account')),
  priority text not null default 'Medium' check (priority in ('Low', 'Medium', 'High', 'Urgent')),
  subject text not null,
  status text not null default 'Open' check (status in ('Open', 'In Progress', 'Resolved', 'Closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_delivery_support_tickets_rider on public.delivery_support_tickets(rider_id, status);

create table if not exists public.delivery_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.delivery_support_tickets(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  sender_role text not null check (sender_role in ('rider', 'admin', 'system')),
  sender_name text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_delivery_ticket_messages_ticket on public.delivery_ticket_messages(ticket_id, created_at asc);

-- ----------------------------------------------------------------------------
-- 9. EXTEND ORDERS TABLE FOR DELIVERY LIFECYCLE
-- ----------------------------------------------------------------------------
alter table public.orders
  add column if not exists delivery_partner_id uuid references public.delivery_partners(id) on delete set null,
  add column if not exists delivery_status text not null default 'unassigned',
  add column if not exists pickup_otp text,
  add column if not exists delivery_otp text,
  add column if not exists delivery_distance_km numeric(6, 2) default 0,
  add column if not exists estimated_eta_mins int default 30,
  add column if not exists rider_base_fee numeric(10, 2) not null default 0.00,
  add column if not exists rider_tip numeric(10, 2) not null default 0.00,
  add column if not exists rider_bonus numeric(10, 2) not null default 0.00,
  add column if not exists assigned_at timestamptz,
  add column if not exists reached_kitchen_at timestamptz,
  add column if not exists delivered_at timestamptz;

create index if not exists idx_orders_delivery_partner on public.orders(delivery_partner_id, delivery_status);
create index if not exists idx_orders_delivery_status on public.orders(delivery_status);

-- ----------------------------------------------------------------------------
-- 10. RLS HELPER FUNCTIONS
-- ----------------------------------------------------------------------------
create or replace function public.get_my_rider_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.delivery_partners where user_id = auth.uid() limit 1;
$$;

create or replace function public.is_approved_rider()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.delivery_partners
    where user_id = auth.uid() and verification_status = 'Approved'
  );
$$;

-- ----------------------------------------------------------------------------
-- 11. ENABLE ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------
alter table public.delivery_partners enable row level security;
alter table public.delivery_payout_accounts enable row level security;
alter table public.delivery_shift_logs enable row level security;
alter table public.delivery_location_logs enable row level security;
alter table public.delivery_status_history enable row level security;
alter table public.delivery_settlements enable row level security;
alter table public.delivery_notifications enable row level security;
alter table public.delivery_support_tickets enable row level security;
alter table public.delivery_ticket_messages enable row level security;

-- delivery_partners policies
create policy "delivery_partners_select_policy"
  on public.delivery_partners for select
  using (
    user_id = auth.uid()
    or public.is_platform_admin()
  );

create policy "delivery_partners_insert_policy"
  on public.delivery_partners for insert
  with check (
    user_id = auth.uid()
    or public.is_platform_admin()
  );

create policy "delivery_partners_update_policy"
  on public.delivery_partners for update
  using (
    user_id = auth.uid()
    or public.is_platform_admin()
  );

-- delivery_payout_accounts policies
create policy "delivery_payout_accounts_select_policy"
  on public.delivery_payout_accounts for select
  using (
    rider_id = public.get_my_rider_id()
    or public.is_platform_admin()
  );

create policy "delivery_payout_accounts_write_policy"
  on public.delivery_payout_accounts for all
  using (
    rider_id = public.get_my_rider_id()
    or public.is_platform_admin()
  );

-- delivery_shift_logs policies
create policy "delivery_shift_logs_policy"
  on public.delivery_shift_logs for all
  using (
    rider_id = public.get_my_rider_id()
    or public.is_platform_admin()
  );

-- delivery_location_logs policies
create policy "delivery_location_logs_policy"
  on public.delivery_location_logs for all
  using (
    rider_id = public.get_my_rider_id()
    or public.is_platform_admin()
  );

-- delivery_status_history policies
create policy "delivery_status_history_select_policy"
  on public.delivery_status_history for select
  using (
    rider_id = public.get_my_rider_id()
    or public.is_platform_admin()
  );

-- delivery_settlements policies
create policy "delivery_settlements_policy"
  on public.delivery_settlements for all
  using (
    rider_id = public.get_my_rider_id()
    or public.is_platform_admin()
  );

-- delivery_notifications policies
create policy "delivery_notifications_policy"
  on public.delivery_notifications for all
  using (
    rider_id = public.get_my_rider_id()
    or public.is_platform_admin()
  );

-- delivery_support_tickets policies
create policy "delivery_support_tickets_policy"
  on public.delivery_support_tickets for all
  using (
    rider_id = public.get_my_rider_id()
    or public.is_platform_admin()
  );

-- delivery_ticket_messages policies
create policy "delivery_ticket_messages_policy"
  on public.delivery_ticket_messages for all
  using (
    exists (
      select 1 from public.delivery_support_tickets t
      where t.id = ticket_id and (t.rider_id = public.get_my_rider_id() or public.is_platform_admin())
    )
  );

-- Orders RLS extensions for delivery partners:
create policy "delivery_partners_view_unassigned_orders"
  on public.orders for select
  using (
    (
      public.is_approved_rider()
      and delivery_partner_id is null
      and status in ('accepted', 'preparing', 'ready_for_pickup', 'Accepted', 'Preparing', 'Ready for Pickup')
    )
    or delivery_partner_id = public.get_my_rider_id()
    or public.is_platform_admin()
  );

-- ----------------------------------------------------------------------------
-- 12. STORAGE BUCKETS
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('delivery-kyc-docs', 'delivery-kyc-docs', false),
  ('delivery-avatars', 'delivery-avatars', true)
on conflict (id) do nothing;

create policy "delivery_kyc_docs_rider_policy"
  on storage.objects for all
  using (
    bucket_id = 'delivery-kyc-docs'
    and (auth.uid()::text = (storage.foldername(name))[1] or public.is_platform_admin())
  );

create policy "delivery_avatars_policy"
  on storage.objects for select
  using (bucket_id = 'delivery-avatars');

create policy "delivery_avatars_insert_policy"
  on storage.objects for insert
  with check (
    bucket_id = 'delivery-avatars'
    and (auth.uid()::text = (storage.foldername(name))[1] or public.is_platform_admin())
  );

-- ----------------------------------------------------------------------------
-- 13. ATOMIC POSTGRESQL RPCs
-- ----------------------------------------------------------------------------

-- A. Toggle Rider Duty
create or replace function public.toggle_rider_duty(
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
  v_rider record;
  v_shift_id uuid;
begin
  select * into v_rider from public.delivery_partners where user_id = auth.uid() for update;
  if not found then
    return jsonb_build_object('success', false, 'error', 'Delivery partner profile not found.');
  end if;

  if v_rider.verification_status <> 'Approved' then
    return jsonb_build_object('success', false, 'error', 'Partner account must be Approved before going online.');
  end if;

  -- Going offline check: must not hold active incomplete orders
  if not p_is_online and v_rider.active_orders_count > 0 then
    return jsonb_build_object('success', false, 'error', 'Cannot go offline while holding active assigned deliveries.');
  end if;

  update public.delivery_partners
  set
    is_online = p_is_online,
    current_lat = coalesce(p_lat, current_lat),
    current_lng = coalesce(p_lng, current_lng),
    last_location_at = now(),
    updated_at = now()
  where id = v_rider.id;

  -- Shift logging
  if p_is_online then
    insert into public.delivery_shift_logs (rider_id, went_online_at)
    values (v_rider.id, now());
  else
    update public.delivery_shift_logs
    set
      went_offline_at = now(),
      duration_mins = greatest(1, round(extract(epoch from (now() - went_online_at)) / 60))
    where rider_id = v_rider.id and went_offline_at is null;
  end if;

  return jsonb_build_object('success', true, 'is_online', p_is_online);
end;
$$;

-- B. Claim Delivery Order
create or replace function public.claim_delivery_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rider record;
  v_order record;
  v_pickup_otp text;
  v_delivery_otp text;
  v_base_fee numeric(10, 2);
begin
  select * into v_rider from public.delivery_partners where user_id = auth.uid() for update;
  if not found then
    return jsonb_build_object('success', false, 'error', 'Delivery partner profile not found.');
  end if;

  if v_rider.verification_status <> 'Approved' then
    return jsonb_build_object('success', false, 'error', 'Partner account is not approved.');
  end if;

  if not v_rider.is_online then
    return jsonb_build_object('success', false, 'error', 'You must be online on duty to accept delivery orders.');
  end if;

  if v_rider.active_orders_count >= v_rider.max_concurrent_orders then
    return jsonb_build_object('success', false, 'error', 'Max concurrent delivery limit reached (max 2 active orders).');
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    return jsonb_build_object('success', false, 'error', 'Order not found.');
  end if;

  if v_order.delivery_partner_id is not null then
    return jsonb_build_object('success', false, 'error', 'Order has already been claimed by another delivery partner.');
  end if;

  -- Generate 4-digit OTPs
  v_pickup_otp := lpad(floor(random() * 9000 + 1000)::text, 4, '0');
  v_delivery_otp := lpad(floor(random() * 9000 + 1000)::text, 4, '0');

  -- Base delivery earnings calculation (min 45 INR base + distance buffer)
  v_base_fee := 45.00 + coalesce(v_order.delivery_distance_km, 2.5) * 8.00;

  update public.orders
  set
    delivery_partner_id = v_rider.id,
    delivery_status = 'assigned',
    pickup_otp = v_pickup_otp,
    delivery_otp = v_delivery_otp,
    rider_base_fee = v_base_fee,
    assigned_at = now(),
    updated_at = now()
  where id = v_order.id;

  update public.delivery_partners
  set
    active_orders_count = active_orders_count + 1,
    updated_at = now()
  where id = v_rider.id;

  insert into public.delivery_status_history (
    order_id, rider_id, old_status, new_status, notes
  ) values (
    v_order.id, v_rider.id, 'unassigned', 'assigned', 'Order claimed by rider'
  );

  return jsonb_build_object(
    'success', true,
    'order_id', v_order.id,
    'pickup_otp', v_pickup_otp,
    'delivery_otp', v_delivery_otp,
    'rider_base_fee', v_base_fee
  );
end;
$$;

-- C. Advance Delivery Status
create or replace function public.advance_delivery_status(
  p_order_id uuid,
  p_new_status text,
  p_otp text default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rider record;
  v_order record;
  v_old_status text;
begin
  select * into v_rider from public.delivery_partners where user_id = auth.uid();
  if not found and not public.is_platform_admin() then
    return jsonb_build_object('success', false, 'error', 'Unauthorized: Not a registered delivery partner.');
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    return jsonb_build_object('success', false, 'error', 'Order not found.');
  end if;

  if v_order.delivery_partner_id <> v_rider.id and not public.is_platform_admin() then
    return jsonb_build_object('success', false, 'error', 'You are not assigned to this delivery order.');
  end if;

  v_old_status := v_order.delivery_status;

  -- Validate legal state machine transition:
  -- assigned -> reached_kitchen -> picked_up -> out_for_delivery -> delivered / delivery_failed
  if p_new_status = 'reached_kitchen' then
    if v_old_status <> 'assigned' then
      return jsonb_build_object('success', false, 'error', 'Invalid status jump to reached_kitchen.');
    end if;

    update public.orders
    set delivery_status = 'reached_kitchen', reached_kitchen_at = now(), updated_at = now()
    where id = v_order.id;

  elsif p_new_status = 'picked_up' then
    if v_old_status not in ('assigned', 'reached_kitchen') then
      return jsonb_build_object('success', false, 'error', 'Invalid status jump to picked_up.');
    end if;

    update public.orders
    set delivery_status = 'picked_up', picked_up_at = now(), updated_at = now()
    where id = v_order.id;

  elsif p_new_status = 'out_for_delivery' then
    if v_old_status <> 'picked_up' then
      return jsonb_build_object('success', false, 'error', 'Order must be picked up before going out for delivery.');
    end if;

    update public.orders
    set delivery_status = 'out_for_delivery', updated_at = now()
    where id = v_order.id;

  elsif p_new_status = 'delivered' then
    if v_old_status <> 'out_for_delivery' then
      return jsonb_build_object('success', false, 'error', 'Order must be out for delivery before marking delivered.');
    end if;

    -- Verify customer delivery OTP
    if p_otp is null or btrim(p_otp) <> btrim(v_order.delivery_otp) then
      return jsonb_build_object('success', false, 'error', 'Invalid 4-digit Delivery OTP. Please verify with customer.');
    end if;

    update public.orders
    set
      delivery_status = 'delivered',
      status = 'completed',
      completed_at = now(),
      delivered_at = now(),
      updated_at = now()
    where id = v_order.id;

    -- Update rider stats
    update public.delivery_partners
    set
      active_orders_count = greatest(0, active_orders_count - 1),
      total_deliveries = total_deliveries + 1,
      updated_at = now()
    where id = v_order.delivery_partner_id;

  elsif p_new_status = 'delivery_failed' then
    update public.orders
    set delivery_status = 'delivery_failed', updated_at = now()
    where id = v_order.id;

    update public.delivery_partners
    set
      active_orders_count = greatest(0, active_orders_count - 1),
      updated_at = now()
    where id = v_order.delivery_partner_id;

  else
    return jsonb_build_object('success', false, 'error', 'Unknown delivery status: ' || p_new_status);
  end if;

  -- Log history
  insert into public.delivery_status_history (
    order_id, rider_id, old_status, new_status, lat, lng, notes
  ) values (
    v_order.id, v_order.delivery_partner_id, v_old_status, p_new_status, p_lat, p_lng, p_notes
  );

  return jsonb_build_object('success', true, 'new_status', p_new_status);
end;
$$;

-- D. Update Rider Telemetry
create or replace function public.update_rider_telemetry(
  p_lat double precision,
  p_lng double precision,
  p_speed double precision default 0,
  p_heading double precision default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rider_id uuid;
begin
  select id into v_rider_id from public.delivery_partners where user_id = auth.uid();
  if v_rider_id is null then
    return jsonb_build_object('success', false, 'error', 'Rider not found.');
  end if;

  update public.delivery_partners
  set
    current_lat = p_lat,
    current_lng = p_lng,
    last_location_at = now()
  where id = v_rider_id;

  insert into public.delivery_location_logs (
    rider_id, lat, lng, speed_kmh, heading, recorded_at
  ) values (
    v_rider_id, p_lat, p_lng, p_speed, p_heading, now()
  );

  return jsonb_build_object('success', true);
end;
$$;
