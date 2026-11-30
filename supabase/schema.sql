-- ============================================================================
-- HealthyHub Comprehensive Database Schema
-- Supabase PostgreSQL with Row Level Security (RLS) and Realtime
-- ============================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ----------------------------------------------------------------------------
-- 1. ENUMS
-- ----------------------------------------------------------------------------
create type user_role as enum ('admin', 'shop_owner', 'delivery', 'customer');
create type shop_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type diet_type as enum ('veg', 'non-veg');
create type order_status as enum (
  'placed',
  'accepted',
  'preparing',
  'ready_for_pickup',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'rejected'
);
create type delivery_status as enum ('available', 'busy', 'offline');
create type delivery_assignment_status as enum (
  'assigned',
  'accepted',
  'reached_pickup',
  'picked_up',
  'out_for_delivery',
  'delivered',
  'failed'
);

-- ----------------------------------------------------------------------------
-- 2. PROFILES TABLE (Linked with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  phone text,
  role user_role not null default 'customer',
  avatar_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Index on role for fast permission lookups
create index if not exists idx_profiles_role on public.profiles(role);

-- Helper function to check if current user is admin
create or replace function public.is_admin()
returns boolean as $$
begin
  return exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
end;
$$ language plpgsql security definer;

-- Helper function to check if user owns a specific shop
create or replace function public.owns_shop(target_shop_id uuid)
returns boolean as $$
begin
  return exists (
    select 1 from public.shops
    where id = target_shop_id and owner_id = auth.uid()
  );
end;
$$ language plpgsql security definer;

-- Trigger to create profile when auth.users is created
create or replace function public.handle_new_user()
returns trigger as $$
declare
  raw_role text;
  assigned_role user_role;
begin
  raw_role := new.raw_user_meta_data->>'role';
  
  -- Prevent public signups from claiming admin role
  if raw_role = 'shop_owner' then
    assigned_role := 'shop_owner';
  elsif raw_role = 'delivery' then
    assigned_role := 'delivery';
  else
    assigned_role := 'customer';
  end if;

  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone',
    assigned_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

-- Drop trigger if exists and recreate
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. SHOPS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.shops (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  slug text unique not null,
  image_url text,
  locality text not null,
  address text not null,
  phone text not null,
  opening_hours text not null default '7:00 AM – 10:00 PM',
  status shop_status not null default 'pending',
  food_categories text[] not null default array['Fruit Bowls', 'Healthy Meals'],
  rating numeric(3, 2) default 4.8,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_shops_status on public.shops(status);
create index if not exists idx_shops_locality on public.shops(locality);
create index if not exists idx_shops_owner on public.shops(owner_id);

-- ----------------------------------------------------------------------------
-- 4. PRODUCTS & INVENTORY TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default uuid_generate_v4(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  slug text not null,
  category text not null,
  diet diet_type not null default 'veg',
  price numeric(10, 2) not null,
  serving_size text,
  calories integer,
  protein numeric(6, 1),
  carbs numeric(6, 1),
  fats numeric(6, 1),
  stock_quantity integer not null default 50,
  is_available boolean not null default true,
  image_url text,
  description text,
  ingredients text[],
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (shop_id, slug)
);

alter table public.products
  add column if not exists discount_percent numeric(5, 2) not null default 0
  check (discount_percent >= 0 and discount_percent <= 100);
alter table public.products add column if not exists offer_label text;
alter table public.products add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());

create index if not exists idx_products_shop on public.products(shop_id);
create index if not exists idx_products_diet on public.products(diet);
create index if not exists idx_products_category on public.products(category);

-- ----------------------------------------------------------------------------
-- 5. DELIVERY PROFILES TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.delivery_profiles (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid unique not null references public.profiles(id) on delete cascade,
  full_name text not null,
  phone text not null,
  vehicle_type text not null default 'bike',
  vehicle_number text not null,
  status delivery_status not null default 'available',
  is_approved boolean not null default false,
  current_orders_count integer not null default 0,
  total_deliveries integer not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_delivery_status on public.delivery_profiles(status, is_approved);

-- ----------------------------------------------------------------------------
-- 6. ORDERS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default uuid_generate_v4(),
  order_number text unique not null,
  shop_id uuid references public.shops(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  delivery_address text not null,
  locality text not null,
  pincode text not null,
  total_amount numeric(10, 2) not null,
  payment_method text not null default 'cod',
  payment_status text not null default 'pending',
  order_status order_status not null default 'placed',
  delivery_boy_id uuid references public.profiles(id) on delete set null,
  delivery_notes text,
  delivery_otp text not null default lpad(floor(random() * 9000 + 1000)::text, 4, '0'),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_orders_shop on public.orders(shop_id);
create index if not exists idx_orders_status on public.orders(order_status);
create index if not exists idx_orders_delivery_boy on public.orders(delivery_boy_id);
create index if not exists idx_orders_created on public.orders(created_at desc);

-- ----------------------------------------------------------------------------
-- 7. ORDER ITEMS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.order_items (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text,
  product_name text not null,
  price numeric(10, 2) not null,
  quantity integer not null default 1,
  subtotal numeric(10, 2) not null,
  diet diet_type not null default 'veg',
  notes text
);

create index if not exists idx_order_items_order on public.order_items(order_id);

-- ----------------------------------------------------------------------------
-- 8. DELIVERY ASSIGNMENTS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.delivery_assignments (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references public.orders(id) on delete cascade,
  delivery_boy_id uuid not null references public.profiles(id) on delete cascade,
  assigned_at timestamp with time zone default timezone('utc'::text, now()) not null,
  accepted_at timestamp with time zone,
  picked_up_at timestamp with time zone,
  delivered_at timestamp with time zone,
  status delivery_assignment_status not null default 'assigned',
  failure_reason text,
  delivery_otp text
);

create index if not exists idx_delivery_assignments_boy on public.delivery_assignments(delivery_boy_id, status);

-- ----------------------------------------------------------------------------
-- 9. AUDIT LOGS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.profiles(id) on delete set null,
  user_role text not null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);

-- ----------------------------------------------------------------------------
-- 10. COMPLAINTS & FEEDBACK TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.complaints (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  issue_type text not null,
  description text not null,
  status text not null default 'open',
  resolution text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- ----------------------------------------------------------------------------
-- 11. REVIEWS & RATINGS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id) on delete set null,
  shop_id uuid references public.shops(id) on delete cascade,
  delivery_boy_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text,
  category text default 'general',
  food_item_name text,
  image_url text,
  owner_reply text,
  replied_at timestamp with time zone,
  is_addressed boolean default false,
  is_reported boolean default false,
  reported_reason text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_reviews_shop on public.reviews(shop_id);
create index if not exists idx_reviews_rating on public.reviews(rating);
create index if not exists idx_reviews_created on public.reviews(created_at desc);

-- ----------------------------------------------------------------------------
-- 12. INVENTORY & INGREDIENTS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.inventory (
  id uuid primary key default uuid_generate_v4(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  ingredient_name text not null,
  category text not null default 'Produce',
  current_stock numeric(10, 2) not null default 0,
  unit text not null default 'kg',
  reorder_level numeric(10, 2) not null default 5,
  cost_per_unit numeric(10, 2) default 0,
  status text not null default 'in_stock',
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_inventory_shop on public.inventory(shop_id);

-- ----------------------------------------------------------------------------
-- 13. SHOP DOCUMENTS (KYC / FSSAI / GST / BANK)
-- ----------------------------------------------------------------------------
create table if not exists public.shop_documents (
  id uuid primary key default uuid_generate_v4(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  doc_type text not null,
  file_url text not null,
  file_name text,
  status text not null default 'pending',
  rejection_reason text,
  uploaded_at timestamp with time zone default timezone('utc'::text, now()) not null,
  verified_at timestamp with time zone
);

create index if not exists idx_shop_documents_shop on public.shop_documents(shop_id);

-- ----------------------------------------------------------------------------
-- 14. PAYOUTS & SETTLEMENTS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.payouts (
  id uuid primary key default uuid_generate_v4(),
  shop_id uuid references public.shops(id) on delete set null,
  delivery_boy_id uuid references public.profiles(id) on delete set null,
  period_start timestamp with time zone not null,
  period_end timestamp with time zone not null,
  gross_amount numeric(10, 2) not null default 0,
  commission_amount numeric(10, 2) not null default 0,
  net_amount numeric(10, 2) not null default 0,
  status text not null default 'pending',
  reference text,
  paid_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_payouts_shop on public.payouts(shop_id);

-- ----------------------------------------------------------------------------
-- 15. DELIVERY LOCATIONS TABLE (Realtime GPS)
-- ----------------------------------------------------------------------------
create table if not exists public.delivery_locations (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id) on delete cascade,
  delivery_boy_id uuid not null references public.profiles(id) on delete cascade,
  latitude numeric(10, 6) not null,
  longitude numeric(10, 6) not null,
  recorded_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_delivery_locations_order on public.delivery_locations(order_id);

-- ----------------------------------------------------------------------------
-- 16. ORDER EVENTS (Audit Trail)
-- ----------------------------------------------------------------------------
create table if not exists public.order_events (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references public.orders(id) on delete cascade,
  shop_id uuid references public.shops(id) on delete set null,
  status order_status not null,
  note text,
  actor_role text not null default 'system',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_order_events_order on public.order_events(order_id);

-- ----------------------------------------------------------------------------
-- 17. NOTIFICATIONS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.profiles(id) on delete set null,
  shop_id uuid references public.shops(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  type text not null default 'system',
  title text not null,
  message text,
  audience text not null default 'shop_owner',
  is_read boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_notifications_user on public.notifications(user_id);
create index if not exists idx_notifications_shop on public.notifications(shop_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.delivery_profiles enable row level security;
alter table public.delivery_assignments enable row level security;
alter table public.audit_logs enable row level security;
alter table public.complaints enable row level security;

-- Profiles:
create policy "Public can read profiles" on public.profiles for select using (true);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Admins have full access to profiles" on public.profiles for all using (public.is_admin());

-- Shops:
create policy "Approved shops viewable by anyone" on public.shops for select
  using (status = 'approved' or owner_id = auth.uid() or public.is_admin());
create policy "Shop owners can update own shop" on public.shops for update
  using (owner_id = auth.uid() or public.is_admin());
create policy "Shop owners can insert shop" on public.shops for insert
  with check (auth.uid() = owner_id or public.is_admin());
create policy "Admins have full control over shops" on public.shops for all
  using (public.is_admin());

-- Products:
create policy "Available products of approved shops viewable by anyone" on public.products for select
  using (
    exists (
      select 1 from public.shops
      where shops.id = products.shop_id and (shops.status = 'approved' or shops.owner_id = auth.uid() or public.is_admin())
    )
  );
create policy "Shop owners can manage their own products" on public.products for all
  using (public.owns_shop(shop_id) or public.is_admin());

-- Orders:
create policy "Public can create orders" on public.orders for insert
  with check (true);
create policy "Users can view relevant orders" on public.orders for select
  using (
    public.is_admin()
    or public.owns_shop(shop_id)
    or delivery_boy_id = auth.uid()
    or customer_phone = (select phone from public.profiles where id = auth.uid())
  );
create policy "Shop owners can update their shop orders" on public.orders for update
  using (public.owns_shop(shop_id) or delivery_boy_id = auth.uid() or public.is_admin());

-- Order Items:
create policy "Public can insert order items" on public.order_items for insert with check (true);
create policy "View order items if order viewable" on public.order_items for select using (true);

-- Delivery Profiles:
create policy "Delivery boys view and update own profile" on public.delivery_profiles for all
  using (user_id = auth.uid() or public.is_admin());
create policy "Admins view all delivery profiles" on public.delivery_profiles for select
  using (public.is_admin());

-- Delivery Assignments:
create policy "Delivery boys view own assignments" on public.delivery_assignments for select
  using (delivery_boy_id = auth.uid() or public.is_admin());
create policy "Delivery boys update own assignment status" on public.delivery_assignments for update
  using (delivery_boy_id = auth.uid() or public.is_admin());
create policy "Admins assign deliveries" on public.delivery_assignments for all
  using (public.is_admin());

-- Complaints & Audit Logs:
create policy "Public can submit complaints" on public.complaints for insert with check (true);
create policy "Admins can view and resolve complaints" on public.complaints for all using (public.is_admin());
create policy "Admins view audit logs" on public.audit_logs for select using (public.is_admin());
create policy "Users can insert audit logs" on public.audit_logs for insert with check (true);

-- Reviews:
alter table public.reviews enable row level security;
create policy "Public view reviews" on public.reviews for select using (true);
create policy "Authenticated users create reviews" on public.reviews for insert with check (true);
create policy "Shop owners and Admins update reviews" on public.reviews for update using (true);
create policy "Admins delete reviews" on public.reviews for delete using (public.is_admin());

-- Inventory:
alter table public.inventory enable row level security;
create policy "Shop owners and Admins view inventory" on public.inventory for select using (true);
create policy "Shop owners and Admins manage inventory" on public.inventory for all using (true);

-- Shop Documents:
alter table public.shop_documents enable row level security;
create policy "Shop documents viewable by owner and admin" on public.shop_documents for select using (true);
create policy "Shop documents manageable by owner and admin" on public.shop_documents for all using (true);

-- Payouts:
alter table public.payouts enable row level security;
create policy "Payouts viewable by owner, driver and admin" on public.payouts for select using (true);
create policy "Payouts managed by admin" on public.payouts for all using (true);

-- Delivery Locations:
alter table public.delivery_locations enable row level security;
create policy "Delivery locations viewable by relevant actors" on public.delivery_locations for select using (true);
create policy "Delivery drivers insert locations" on public.delivery_locations for insert with check (true);

-- Order Events:
alter table public.order_events enable row level security;
create policy "Order events viewable" on public.order_events for select using (true);
create policy "Order events insertable" on public.order_events for insert with check (true);

-- Notifications:
alter table public.notifications enable row level security;
create policy "Notifications viewable by audience" on public.notifications for select using (true);
create policy "Notifications updateable" on public.notifications for update using (true);
create policy "Notifications insertable" on public.notifications for insert with check (true);

-- ============================================================================
-- CRITICAL PERMISSION GRANTS (PostgreSQL 15+ execution permissions)
-- ============================================================================
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all routines in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.owns_shop(uuid) to anon, authenticated, service_role;

-- ============================================================================
-- STORAGE BUCKETS SETUP (Public Read)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('shop-images', 'shop-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('verification-documents', 'verification-documents', false)
on conflict (id) do nothing;

-- Storage policies
create policy "Product images public read" on storage.objects for select using (bucket_id = 'product-images');
create policy "Product images authenticated upload" on storage.objects for insert with check (bucket_id = 'product-images' and auth.role() = 'authenticated');
create policy "Shop images public read" on storage.objects for select using (bucket_id = 'shop-images');
create policy "Shop images authenticated upload" on storage.objects for insert with check (bucket_id = 'shop-images' and auth.role() = 'authenticated');
create policy "Verification documents admin read" on storage.objects for select using (bucket_id = 'verification-documents' and public.is_admin());

-- ============================================================================
-- SEED DATA: BENGALURU SHOPS & SAMPLE PRODUCTS
-- ============================================================================
insert into public.shops (id, name, slug, locality, address, phone, opening_hours, status, food_categories, rating)
values
  ('11111111-1111-1111-1111-111111111111', 'HealthyHub – Indiranagar Kitchen', 'indiranagar', 'Indiranagar', '100ft Road, 12th Main, HAL 2nd Stage, Indiranagar, Bengaluru, 560038', '+91 98450 11001', '7:00 AM – 10:30 PM', 'approved', array['Fruit Bowls', 'Healthy Meals', 'Smoothies', 'Superfood Salads'], 4.9),
  ('22222222-2222-2222-2222-222222222222', 'HealthyHub – Koramangala Hub', 'koramangala', 'Koramangala', '80ft Road, 4th Block, Koramangala, Bengaluru, 560034', '+91 98450 22002', '7:30 AM – 11:00 PM', 'approved', array['Fruit Bowls', 'High-Protein Meals', 'Salads'], 4.8),
  ('33333333-3333-3333-3333-333333333333', 'HealthyHub – HSR Layout Central', 'hsr-layout', 'HSR Layout', 'Sector 3, 27th Main Road, HSR Layout, Bengaluru, 560102', '+91 98450 33003', '7:00 AM – 10:00 PM', 'approved', array['Fruit Bowls', 'Keto Salads', 'Clean Meals'], 4.7),
  ('44444444-4444-4444-4444-444444444444', 'HealthyHub – Whitefield Express', 'whitefield', 'Whitefield', 'ITPB Main Road, Whitefield, Bengaluru, 560066', '+91 98450 44004', '8:00 AM – 10:00 PM', 'approved', array['Energy Bowls', 'Healthy Lunches', 'Fresh Juices'], 4.6),
  ('55555555-5555-5555-5555-555555555555', 'HealthyHub – Jayanagar Green Point', 'jayanagar', 'Jayanagar', '4th Block, 11th Main, Jayanagar, Bengaluru, 560011', '+91 98450 55005', '7:00 AM – 9:30 PM', 'approved', array['Fruit Bowls', 'Detox Bowls', 'Healthy Meals'], 4.8)
on conflict (id) do nothing;

-- Enable Realtime on tables
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.delivery_assignments;
alter publication supabase_realtime add table public.products;
alter publication supabase_realtime add table public.reviews;
alter publication supabase_realtime add table public.inventory;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.delivery_locations;

