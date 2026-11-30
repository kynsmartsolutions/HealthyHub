-- ============================================================================
-- HealthyHub — Admin schema sync & security hardening
-- Idempotent: safe to run multiple times in the Supabase SQL Editor.
--
-- The live project was missing parts of 20261031120000_shop_and_delivery_verification_fields.sql,
-- which made Admin Portal verification/edit actions fail with PGRST204
-- "Could not find the '<column>' column in the schema cache".
-- ============================================================================

-- 1. SHOPS — verification details and document references
alter table public.shops
  add column if not exists owner_name text,
  add column if not exists owner_email text,
  add column if not exists description text,
  add column if not exists logo_url text,
  add column if not exists cover_image_url text,
  add column if not exists fssai_number text,
  add column if not exists gst_number text,
  add column if not exists trade_license_number text,
  add column if not exists fssai_doc_url text,
  add column if not exists gst_doc_url text,
  add column if not exists trade_license_doc_url text,
  add column if not exists rejection_reason text,
  add column if not exists availability_status text not null default 'closed',
  add column if not exists is_accepting_orders boolean not null default false,
  add column if not exists estimated_prep_time_minutes integer not null default 25,
  add column if not exists commission_rate numeric(5, 2) not null default 15.00,
  add column if not exists latitude numeric(10, 6),
  add column if not exists longitude numeric(10, 6),
  add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());

-- 2. DELIVERY PROFILES — partner KYC and banking
alter table public.delivery_profiles
  add column if not exists email text,
  add column if not exists profile_photo_url text,
  add column if not exists address text,
  add column if not exists driving_license_number text,
  add column if not exists driving_license_url text,
  add column if not exists insurance_policy_number text,
  add column if not exists insurance_doc_url text,
  add column if not exists bank_name text,
  add column if not exists bank_account_number text,
  add column if not exists bank_ifsc text,
  add column if not exists bank_account_holder text,
  add column if not exists rejection_reason text,
  add column if not exists rating numeric(3, 2) not null default 4.90,
  add column if not exists rating_count integer not null default 1,
  add column if not exists current_latitude numeric(10, 6),
  add column if not exists current_longitude numeric(10, 6),
  add column if not exists last_location_at timestamp with time zone,
  add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());

-- 3. ORDERS — timestamps, fees, settlement and rider snapshot columns
alter table public.orders
  add column if not exists accepted_at timestamp with time zone,
  add column if not exists preparing_at timestamp with time zone,
  add column if not exists ready_at timestamp with time zone,
  add column if not exists picked_up_at timestamp with time zone,
  add column if not exists completed_at timestamp with time zone,
  add column if not exists cancelled_at timestamp with time zone,
  add column if not exists cancellation_reason text,
  add column if not exists cancelled_by text,
  add column if not exists delivery_fee numeric(10, 2) not null default 40.00,
  add column if not exists commission_amount numeric(10, 2) not null default 0.00,
  add column if not exists net_amount numeric(10, 2),
  add column if not exists payout_id uuid,
  add column if not exists estimated_prep_time_minutes integer,
  add column if not exists rejection_reason text,
  add column if not exists delivery_boy_name text,
  add column if not exists delivery_boy_phone text;

-- 4. DELIVERY ASSIGNMENTS — pickup tracking
alter table public.delivery_assignments
  add column if not exists reached_pickup_at timestamp with time zone,
  add column if not exists shop_id uuid references public.shops(id) on delete set null;

-- 5. Delivery assignment RPCs used by the Admin + Delivery portals
create or replace function public.assign_delivery_partner(
  p_order_id uuid,
  p_delivery_user_id uuid
)
returns void as $$
begin
  update public.orders
  set delivery_boy_id = p_delivery_user_id,
      order_status = case when order_status = 'placed' then 'accepted'::order_status else order_status end,
      updated_at = timezone('utc'::text, now())
  where id = p_order_id;

  insert into public.delivery_assignments (
    order_id,
    delivery_boy_id,
    assigned_at,
    status
  )
  values (
    p_order_id,
    p_delivery_user_id,
    timezone('utc'::text, now()),
    'assigned'
  );

  insert into public.notifications (
    user_id,
    order_id,
    type,
    title,
    message,
    audience
  )
  values (
    p_delivery_user_id,
    p_order_id,
    'delivery_assigned',
    'New Delivery Assignment',
    'You have been assigned a new delivery order.',
    'delivery'
  );
end;
$$ language plpgsql security definer;

grant execute on function public.assign_delivery_partner(uuid, uuid) to anon, authenticated;

create or replace function public.advance_delivery_assignment(
  p_order_id uuid,
  p_action text,
  p_otp text default null,
  p_failure_reason text default null
)
returns void as $$
declare
  v_current_otp text;
begin
  if p_action = 'accept' then
    update public.delivery_assignments
    set status = 'accepted', accepted_at = timezone('utc'::text, now())
    where order_id = p_order_id;

  elsif p_action = 'reject' then
    update public.delivery_assignments
    set status = 'failed', failure_reason = coalesce(p_failure_reason, 'Partner declined request')
    where order_id = p_order_id;

    update public.orders
    set delivery_boy_id = null, updated_at = timezone('utc'::text, now())
    where id = p_order_id;

  elsif p_action = 'reached_pickup' then
    update public.delivery_assignments
    set status = 'reached_pickup', reached_pickup_at = timezone('utc'::text, now())
    where order_id = p_order_id;

  elsif p_action = 'picked_up' then
    update public.delivery_assignments
    set status = 'picked_up', picked_up_at = timezone('utc'::text, now())
    where order_id = p_order_id;

    update public.orders
    set order_status = 'out_for_delivery', picked_up_at = timezone('utc'::text, now()), updated_at = timezone('utc'::text, now())
    where id = p_order_id;

  elsif p_action = 'delivered' then
    select delivery_otp into v_current_otp from public.orders where id = p_order_id;
    if p_otp is not null and btrim(p_otp) <> '' and v_current_otp is not null and btrim(v_current_otp) <> btrim(p_otp) then
      raise exception 'Invalid delivery OTP entered';
    end if;

    update public.delivery_assignments
    set status = 'delivered', delivered_at = timezone('utc'::text, now())
    where order_id = p_order_id;

    update public.orders
    set order_status = 'delivered', payment_status = 'completed', completed_at = timezone('utc'::text, now()), updated_at = timezone('utc'::text, now())
    where id = p_order_id;

    update public.delivery_profiles
    set total_deliveries = coalesce(total_deliveries, 0) + 1,
        current_orders_count = greatest(0, coalesce(current_orders_count, 1) - 1),
        updated_at = timezone('utc'::text, now())
    where user_id = auth.uid();
  end if;
end;
$$ language plpgsql security definer;

grant execute on function public.advance_delivery_assignment(uuid, text, text, text) to anon, authenticated;

-- 6. SECURITY: block self-promotion to admin while allowing non-role profile edits
create or replace function public.guard_profile_role()
returns trigger as $$
begin
  if new.role is distinct from old.role
     and coalesce(auth.role(), 'service_role') <> 'service_role'
     and not public.is_admin() then
    raise exception 'Only an administrator can change account roles';
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists guard_profile_role on public.profiles;
create trigger guard_profile_role
  before update on public.profiles
  for each row execute function public.guard_profile_role();

-- 7. Ensure helper functions stay callable by API roles
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.owns_shop(uuid) to anon, authenticated, service_role;

-- 8. Realtime tables used by the Admin Portal (skip if already published)
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'orders', 'shops', 'delivery_profiles', 'products', 'delivery_assignments',
    'reviews', 'inventory', 'notifications', 'delivery_locations'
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
