-- ============================================================================
-- HealthyHub Super Admin Portal Backend
-- Tables, RLS, Storage policies & Atomic RPCs for Super Admin Operations
-- Idempotent and additive. Safe to run more than once.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ADMIN USERS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  admin_role text not null default 'super_admin' check (admin_role in ('super_admin', 'operations_admin', 'finance_admin', 'support_admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_admin_users_role on public.admin_users(admin_role);
create index if not exists idx_admin_users_active on public.admin_users(is_active);

-- Seed admin_users from existing profiles with role = 'admin'
do $$
begin
  if exists (select 1 from information_schema.tables where table_name = 'profiles') then
    insert into public.admin_users (user_id, full_name, email, admin_role, is_active)
    select
      p.id,
      coalesce(nullif(p.full_name, ''), 'HealthyHub Administrator'),
      coalesce(nullif(p.email, ''), 'admin@healthyhub.in'),
      case
        when p.admin_role in ('super_admin', 'operations_admin', 'finance_admin', 'support_admin') then p.admin_role
        when p.admin_role = 'operations_manager' then 'operations_admin'
        when p.admin_role = 'support_executive' then 'support_admin'
        else 'super_admin'
      end,
      coalesce(p.is_active, true)
    from public.profiles p
    where p.role = 'admin'
    on conflict (user_id) do update set
      admin_role = excluded.admin_role,
      is_active = excluded.is_active;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 2. ADMIN AUDIT LOGS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users(id) on delete set null,
  admin_name text,
  action_type text not null,
  target_table text not null,
  target_id text,
  shop_id uuid references public.shops(id) on delete set null,
  previous_state jsonb,
  new_state jsonb,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_logs_action on public.admin_audit_logs(action_type);
create index if not exists idx_admin_audit_logs_target on public.admin_audit_logs(target_table, target_id);
create index if not exists idx_admin_audit_logs_shop on public.admin_audit_logs(shop_id);
create index if not exists idx_admin_audit_logs_created on public.admin_audit_logs(created_at desc);

-- ----------------------------------------------------------------------------
-- 3. PLATFORM SETTINGS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.platform_settings (
  id text primary key default 'default',
  default_commission_percent numeric(5, 2) not null default 15.00 check (default_commission_percent >= 0 and default_commission_percent <= 100),
  tax_gst_percent numeric(5, 2) not null default 5.00 check (tax_gst_percent >= 0 and tax_gst_percent <= 100),
  settlement_cycle_days integer not null default 7 check (settlement_cycle_days >= 1),
  min_payout_threshold numeric(10, 2) not null default 500.00 check (min_payout_threshold >= 0),
  maintenance_mode boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id, default_commission_percent, tax_gst_percent, settlement_cycle_days, min_payout_threshold, maintenance_mode)
values ('default', 15.00, 5.00, 7, 500.00, false)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 4. ADMIN ANNOUNCEMENTS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.admin_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  audience text not null default 'all' check (audience in ('all_shops', 'approved_shops', 'customers', 'all')),
  priority text not null default 'info' check (priority in ('info', 'warning', 'urgent')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_announcements_created on public.admin_announcements(created_at desc);

-- ----------------------------------------------------------------------------
-- 5. EXTEND SHOPS TABLE
-- ----------------------------------------------------------------------------
alter table public.shops
  add column if not exists commission_percent numeric(5, 2),
  add column if not exists verification_notes text,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists suspended_reason text;

-- ----------------------------------------------------------------------------
-- 6. RLS HELPER FUNCTION: is_platform_admin()
-- ----------------------------------------------------------------------------
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = auth.uid() and is_active = true
  ) or exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and coalesce(is_active, true) = true
  );
$$;

grant execute on function public.is_platform_admin() to authenticated, anon;

-- Update legacy is_admin to align with is_platform_admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_admin();
$$;

-- ----------------------------------------------------------------------------
-- 7. RLS POLICIES FOR ADMIN TABLES
-- ----------------------------------------------------------------------------
alter table public.admin_users enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.platform_settings enable row level security;
alter table public.admin_announcements enable row level security;

-- admin_users
drop policy if exists "admin_users_select" on public.admin_users;
create policy "admin_users_select" on public.admin_users
  for select using (public.is_platform_admin());

drop policy if exists "admin_users_manage" on public.admin_users;
create policy "admin_users_manage" on public.admin_users
  for all using (public.is_platform_admin())
  with check (public.is_platform_admin());

-- admin_audit_logs: Admins can read audit logs; system writes via security definer
drop policy if exists "admin_audit_logs_select" on public.admin_audit_logs;
create policy "admin_audit_logs_select" on public.admin_audit_logs
  for select using (public.is_platform_admin());

drop policy if exists "admin_audit_logs_insert" on public.admin_audit_logs;
create policy "admin_audit_logs_insert" on public.admin_audit_logs
  for insert with check (public.is_platform_admin());

-- platform_settings
drop policy if exists "platform_settings_select" on public.platform_settings;
create policy "platform_settings_select" on public.platform_settings
  for select using (true); -- Public/shops can read basic settings

drop policy if exists "platform_settings_manage" on public.platform_settings;
create policy "platform_settings_manage" on public.platform_settings
  for all using (public.is_platform_admin())
  with check (public.is_platform_admin());

-- admin_announcements
drop policy if exists "admin_announcements_select" on public.admin_announcements;
create policy "admin_announcements_select" on public.admin_announcements
  for select using (true);

drop policy if exists "admin_announcements_manage" on public.admin_announcements;
create policy "admin_announcements_manage" on public.admin_announcements
  for all using (public.is_platform_admin())
  with check (public.is_platform_admin());

-- Add universal Admin policies to existing tables
do $$
begin
  -- shops
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'shops') then
    drop policy if exists "admin_all_shops" on public.shops;
    create policy "admin_all_shops" on public.shops
      for all using (public.is_platform_admin())
      with check (public.is_platform_admin());
  end if;

  -- shop_payout_accounts
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'shop_payout_accounts') then
    drop policy if exists "admin_all_payout_accounts" on public.shop_payout_accounts;
    create policy "admin_all_payout_accounts" on public.shop_payout_accounts
      for all using (public.is_platform_admin())
      with check (public.is_platform_admin());
  end if;

  -- orders
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'orders') then
    drop policy if exists "admin_all_orders" on public.orders;
    create policy "admin_all_orders" on public.orders
      for all using (public.is_platform_admin())
      with check (public.is_platform_admin());
  end if;

  -- products
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'products') then
    drop policy if exists "admin_all_products" on public.products;
    create policy "admin_all_products" on public.products
      for all using (public.is_platform_admin())
      with check (public.is_platform_admin());
  end if;

  -- shop_categories
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'shop_categories') then
    drop policy if exists "admin_all_categories" on public.shop_categories;
    create policy "admin_all_categories" on public.shop_categories
      for all using (public.is_platform_admin())
      with check (public.is_platform_admin());
  end if;

  -- shop_reviews
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'shop_reviews') then
    drop policy if exists "admin_all_reviews" on public.shop_reviews;
    create policy "admin_all_reviews" on public.shop_reviews
      for all using (public.is_platform_admin())
      with check (public.is_platform_admin());
  end if;

  -- shop_refunds
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'shop_refunds') then
    drop policy if exists "admin_all_refunds" on public.shop_refunds;
    create policy "admin_all_refunds" on public.shop_refunds
      for all using (public.is_platform_admin())
      with check (public.is_platform_admin());
  end if;

  -- shop_settlements
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'shop_settlements') then
    drop policy if exists "admin_all_settlements" on public.shop_settlements;
    create policy "admin_all_settlements" on public.shop_settlements
      for all using (public.is_platform_admin())
      with check (public.is_platform_admin());
  end if;

  -- shop_support_tickets
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'shop_support_tickets') then
    drop policy if exists "admin_all_tickets" on public.shop_support_tickets;
    create policy "admin_all_tickets" on public.shop_support_tickets
      for all using (public.is_platform_admin())
      with check (public.is_platform_admin());
  end if;

  -- support_ticket_messages
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'support_ticket_messages') then
    drop policy if exists "admin_all_ticket_messages" on public.support_ticket_messages;
    create policy "admin_all_ticket_messages" on public.support_ticket_messages
      for all using (public.is_platform_admin())
      with check (public.is_platform_admin());
  end if;

  -- shop_notifications
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'shop_notifications') then
    drop policy if exists "admin_all_notifications" on public.shop_notifications;
    create policy "admin_all_notifications" on public.shop_notifications
      for all using (public.is_platform_admin())
      with check (public.is_platform_admin());
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 8. STORAGE BUCKET ACCESS FOR ADMINS
-- ----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    drop policy if exists "admin_select_verification_docs" on storage.objects;
    create policy "admin_select_verification_docs" on storage.objects
      for select using (
        bucket_id in ('shop-verification-docs', 'verification-documents', 'shop-assets', 'product-images')
        and public.is_platform_admin()
      );
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 9. ATOMIC RPC: admin_review_shop
-- ----------------------------------------------------------------------------
create or replace function public.admin_review_shop(
  p_shop_id uuid,
  p_new_status text,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_status text;
  v_owner_id uuid;
  v_shop_name text;
  v_canonical_status text;
  v_legacy_status text;
  v_admin_name text;
begin
  if not public.is_platform_admin() then
    raise exception 'Unauthorized: Only platform administrators can review shops';
  end if;

  -- Normalize status to Canonical Title Case
  case lower(replace(p_new_status, '_', ' '))
    when 'approved' then
      v_canonical_status := 'Approved';
      v_legacy_status := 'approved';
    when 'rejected' then
      v_canonical_status := 'Rejected';
      v_legacy_status := 'rejected';
    when 'resubmission required' then
      v_canonical_status := 'Resubmission Required';
      v_legacy_status := 'pending_verification';
    when 'resubmission_required' then
      v_canonical_status := 'Resubmission Required';
      v_legacy_status := 'pending_verification';
    when 'suspended' then
      v_canonical_status := 'Suspended';
      v_legacy_status := 'suspended';
    when 'under review' then
      v_canonical_status := 'Under Review';
      v_legacy_status := 'pending_verification';
    when 'under_review' then
      v_canonical_status := 'Under Review';
      v_legacy_status := 'pending_verification';
    when 'submitted' then
      v_canonical_status := 'Submitted';
      v_legacy_status := 'pending_verification';
    else
      v_canonical_status := p_new_status;
      v_legacy_status := 'pending_verification';
  end case;

  select verification_status, owner_id, name
  into v_old_status, v_owner_id, v_shop_name
  from public.shops
  where id = p_shop_id;

  if not found then
    raise exception 'Shop not found with id %', p_shop_id;
  end if;

  select coalesce(full_name, 'Admin')
  into v_admin_name
  from public.admin_users
  where user_id = auth.uid();

  -- Update shop status and metadata
  update public.shops
  set
    verification_status = v_canonical_status,
    status = v_legacy_status,
    verification_notes = p_notes,
    reviewed_by = auth.uid(),
    reviewed_at = now(),
    suspended_reason = case when v_canonical_status = 'Suspended' then p_notes else null end,
    is_verified = (v_canonical_status = 'Approved'),
    is_accepting_orders = case when v_canonical_status = 'Approved' then is_accepting_orders else false end,
    updated_at = now()
  where id = p_shop_id;

  -- Log to admin audit trail
  insert into public.admin_audit_logs (
    admin_id,
    admin_name,
    action_type,
    target_table,
    target_id,
    shop_id,
    previous_state,
    new_state,
    notes
  ) values (
    auth.uid(),
    v_admin_name,
    'review_shop_' || lower(replace(v_canonical_status, ' ', '_')),
    'shops',
    p_shop_id::text,
    p_shop_id,
    jsonb_build_object('verification_status', v_old_status),
    jsonb_build_object('verification_status', v_canonical_status, 'legacy_status', v_legacy_status),
    p_notes
  );

  -- Notify shop owner
  insert into public.shop_notifications (
    shop_id,
    type,
    title,
    message
  ) values (
    p_shop_id,
    'verification',
    case v_canonical_status
      when 'Approved' then 'Shop Verification Approved 🎉'
      when 'Rejected' then 'Shop Verification Rejected'
      when 'Resubmission Required' then 'Action Needed: Update Verification Documents'
      when 'Suspended' then 'Shop Temporarily Suspended'
      else 'Shop Status Updated: ' || v_canonical_status
    end,
    case v_canonical_status
      when 'Approved' then 'Congratulations! Your shop ' || v_shop_name || ' has been approved and is now live on HealthyHub.'
      when 'Rejected' then 'Your verification was not approved. Reason: ' || coalesce(p_notes, 'Requirements not met.')
      when 'Resubmission Required' then 'Please re-upload your verification documents. Admin note: ' || coalesce(p_notes, 'Check required documents.')
      when 'Suspended' then 'Your shop has been suspended by administration. Reason: ' || coalesce(p_notes, 'Policy review in progress.')
      else 'Your shop status has been updated to ' || v_canonical_status || '.'
    end
  );

  return jsonb_build_object(
    'success', true,
    'shop_id', p_shop_id,
    'previous_status', v_old_status,
    'new_status', v_canonical_status,
    'reviewed_at', now()
  );
end;
$$;

grant execute on function public.admin_review_shop(uuid, text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 10. ATOMIC RPC: admin_generate_settlement_cycle
-- ----------------------------------------------------------------------------
create or replace function public.admin_generate_settlement_cycle(
  p_shop_id uuid,
  p_period_start timestamptz,
  p_period_end timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gross_sales numeric(12, 2) := 0;
  v_discounts numeric(12, 2) := 0;
  v_refunds numeric(12, 2) := 0;
  v_commission numeric(12, 2) := 0;
  v_taxes numeric(12, 2) := 0;
  v_net_payable numeric(12, 2) := 0;
  v_settlement_id uuid;
  v_settlement_num text;
  v_orders_count integer := 0;
  v_shop_commission_rate numeric(5, 2);
  v_default_commission numeric(5, 2);
  v_effective_rate numeric(5, 2);
  v_payout_account_id uuid;
  v_admin_name text;
begin
  if not public.is_platform_admin() then
    raise exception 'Unauthorized: Only platform administrators can generate settlement cycles';
  end if;

  -- Commission rate hierarchy: shop override -> platform default -> 15%
  select commission_percent into v_shop_commission_rate from public.shops where id = p_shop_id;
  select default_commission_percent into v_default_commission from public.platform_settings where id = 'default';
  v_effective_rate := coalesce(v_shop_commission_rate, v_default_commission, 15.00);

  -- Payout account
  select id into v_payout_account_id
  from public.shop_payout_accounts
  where shop_id = p_shop_id and is_verified = true
  limit 1;

  -- Aggregate completed orders in range
  select
    coalesce(sum(total_amount), 0),
    coalesce(sum(coalesce(discount_amount, 0)), 0),
    coalesce(sum(coalesce(commission_amount, round(total_amount * (v_effective_rate / 100), 2))), 0),
    count(*)
  into v_gross_sales, v_discounts, v_commission, v_orders_count
  from public.orders
  where shop_id = p_shop_id
    and order_status in ('completed', 'Completed')
    and created_at >= p_period_start
    and created_at <= p_period_end;

  -- Aggregate completed refunds in range
  select coalesce(sum(amount), 0)
  into v_refunds
  from public.shop_refunds
  where shop_id = p_shop_id
    and status in ('completed', 'Completed')
    and created_at >= p_period_start
    and created_at <= p_period_end;

  -- Tax component (5% GST inclusive base)
  v_taxes := round((v_gross_sales * 5) / 105, 2);
  v_net_payable := round(v_gross_sales - v_commission - v_refunds, 2);

  v_settlement_num := 'SET-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substring(gen_random_uuid()::text, 1, 6));

  insert into public.shop_settlements (
    shop_id,
    settlement_number,
    period_start,
    period_end,
    gross_sales,
    discounts,
    refunds,
    commission,
    taxes,
    net_payable,
    status,
    payout_account_id
  ) values (
    p_shop_id,
    v_settlement_num,
    p_period_start,
    p_period_end,
    v_gross_sales,
    v_discounts,
    v_refunds,
    v_commission,
    v_taxes,
    v_net_payable,
    'pending',
    v_payout_account_id
  ) returning id into v_settlement_id;

  select coalesce(full_name, 'Admin')
  into v_admin_name
  from public.admin_users
  where user_id = auth.uid();

  -- Audit log
  insert into public.admin_audit_logs (
    admin_id,
    admin_name,
    action_type,
    target_table,
    target_id,
    shop_id,
    new_state,
    notes
  ) values (
    auth.uid(),
    v_admin_name,
    'generate_settlement_cycle',
    'shop_settlements',
    v_settlement_id::text,
    p_shop_id,
    jsonb_build_object(
      'settlement_number', v_settlement_num,
      'gross_sales', v_gross_sales,
      'commission', v_commission,
      'refunds', v_refunds,
      'net_payable', v_net_payable,
      'orders_count', v_orders_count
    ),
    'Settlement generated for period ' || to_char(p_period_start, 'YYYY-MM-DD') || ' to ' || to_char(p_period_end, 'YYYY-MM-DD')
  );

  return jsonb_build_object(
    'success', true,
    'settlement_id', v_settlement_id,
    'settlement_number', v_settlement_num,
    'gross_sales', v_gross_sales,
    'commission', v_commission,
    'net_payable', v_net_payable,
    'orders_count', v_orders_count
  );
end;
$$;

grant execute on function public.admin_generate_settlement_cycle(uuid, timestamptz, timestamptz) to authenticated;

-- ----------------------------------------------------------------------------
-- 11. ATOMIC RPC: admin_mark_settlement_paid
-- ----------------------------------------------------------------------------
create or replace function public.admin_mark_settlement_paid(
  p_settlement_id uuid,
  p_payout_ref text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_id uuid;
  v_settlement_num text;
  v_net_amount numeric(12, 2);
  v_admin_name text;
begin
  if not public.is_platform_admin() then
    raise exception 'Unauthorized: Only platform administrators can mark settlements as paid';
  end if;

  select shop_id, settlement_number, net_payable
  into v_shop_id, v_settlement_num, v_net_amount
  from public.shop_settlements
  where id = p_settlement_id;

  if not found then
    raise exception 'Settlement record not found';
  end if;

  update public.shop_settlements
  set
    status = 'settled',
    utr_reference = p_payout_ref,
    settled_at = now()
  where id = p_settlement_id;

  select coalesce(full_name, 'Admin')
  into v_admin_name
  from public.admin_users
  where user_id = auth.uid();

  insert into public.admin_audit_logs (
    admin_id,
    admin_name,
    action_type,
    target_table,
    target_id,
    shop_id,
    new_state,
    notes
  ) values (
    auth.uid(),
    v_admin_name,
    'mark_settlement_paid',
    'shop_settlements',
    p_settlement_id::text,
    v_shop_id,
    jsonb_build_object('utr_reference', p_payout_ref, 'status', 'settled'),
    'Settlement ' || v_settlement_num || ' paid via ref ' || p_payout_ref
  );

  insert into public.shop_notifications (
    shop_id,
    type,
    title,
    message
  ) values (
    v_shop_id,
    'payment',
    'Payout Disbursed: ₹' || v_net_amount,
    'Your settlement ' || v_settlement_num || ' of ₹' || v_net_amount || ' has been transferred. UTR/Ref: ' || p_payout_ref
  );

  return jsonb_build_object(
    'success', true,
    'settlement_id', p_settlement_id,
    'utr_reference', p_payout_ref,
    'status', 'settled'
  );
end;
$$;

grant execute on function public.admin_mark_settlement_paid(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 12. ATOMIC RPC: admin_process_refund
-- ----------------------------------------------------------------------------
create or replace function public.admin_process_refund(
  p_refund_id uuid,
  p_status text,
  p_gateway_ref text default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_id uuid;
  v_order_id uuid;
  v_amount numeric(10, 2);
  v_old_status text;
  v_admin_name text;
begin
  if not public.is_platform_admin() then
    raise exception 'Unauthorized: Only platform administrators can process refunds';
  end if;

  select shop_id, order_id, amount, status
  into v_shop_id, v_order_id, v_amount, v_old_status
  from public.shop_refunds
  where id = p_refund_id;

  if not found then
    raise exception 'Refund record not found';
  end if;

  update public.shop_refunds
  set
    status = p_status,
    transaction_ref = coalesce(p_gateway_ref, transaction_ref),
    updated_at = now()
  where id = p_refund_id;

  select coalesce(full_name, 'Admin')
  into v_admin_name
  from public.admin_users
  where user_id = auth.uid();

  insert into public.admin_audit_logs (
    admin_id,
    admin_name,
    action_type,
    target_table,
    target_id,
    shop_id,
    previous_state,
    new_state,
    notes
  ) values (
    auth.uid(),
    v_admin_name,
    'process_refund_' || p_status,
    'shop_refunds',
    p_refund_id::text,
    v_shop_id,
    jsonb_build_object('status', v_old_status),
    jsonb_build_object('status', p_status, 'transaction_ref', p_gateway_ref),
    p_notes
  );

  insert into public.shop_notifications (
    shop_id,
    type,
    title,
    message
  ) values (
    v_shop_id,
    'payment',
    'Refund Status Updated: ' || p_status,
    'Refund of ₹' || v_amount || ' marked as ' || p_status || '. Ref: ' || coalesce(p_gateway_ref, 'N/A')
  );

  return jsonb_build_object(
    'success', true,
    'refund_id', p_refund_id,
    'status', p_status
  );
end;
$$;

grant execute on function public.admin_process_refund(uuid, text, text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 13. ATOMIC RPC: admin_broadcast_announcement
-- ----------------------------------------------------------------------------
create or replace function public.admin_broadcast_announcement(
  p_title text,
  p_message text,
  p_audience text default 'all',
  p_priority text default 'info'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_announcement_id uuid;
  v_count integer := 0;
  v_admin_name text;
begin
  if not public.is_platform_admin() then
    raise exception 'Unauthorized: Only platform administrators can broadcast announcements';
  end if;

  insert into public.admin_announcements (
    title,
    message,
    audience,
    priority,
    created_by
  ) values (
    p_title,
    p_message,
    p_audience,
    p_priority,
    auth.uid()
  ) returning id into v_announcement_id;

  select coalesce(full_name, 'Admin')
  into v_admin_name
  from public.admin_users
  where user_id = auth.uid();

  -- Fan out to shop notifications for shops
  if p_audience in ('all', 'all_shops', 'approved_shops') then
    insert into public.shop_notifications (
      shop_id,
      type,
      title,
      message
    )
    select
      s.id,
      'announcement',
      p_title,
      p_message
    from public.shops s
    where (p_audience <> 'approved_shops' or s.verification_status = 'Approved');

    get diagnostics v_count = row_count;
  end if;

  insert into public.admin_audit_logs (
    admin_id,
    admin_name,
    action_type,
    target_table,
    target_id,
    new_state,
    notes
  ) values (
    auth.uid(),
    v_admin_name,
    'broadcast_announcement',
    'admin_announcements',
    v_announcement_id::text,
    jsonb_build_object('title', p_title, 'audience', p_audience, 'priority', p_priority, 'shops_notified', v_count),
    'Announcement broadcasted to ' || p_audience
  );

  return jsonb_build_object(
    'success', true,
    'announcement_id', v_announcement_id,
    'shops_notified', v_count
  );
end;
$$;

grant execute on function public.admin_broadcast_announcement(text, text, text, text) to authenticated;
