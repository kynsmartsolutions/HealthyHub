-- ============================================================================
-- HealthyHub: demo shop catalogue, shop-owner account administration
-- Additive and idempotent. Existing shops, products, orders and RLS remain.
-- ============================================================================

-- 1. Demo markers -------------------------------------------------------------
alter table public.shops
  add column if not exists owner_email text,
  add column if not exists is_demo boolean not null default false;

alter table public.products
  add column if not exists is_demo boolean not null default false;

create index if not exists idx_shops_is_demo on public.shops(is_demo) where is_demo;
create index if not exists idx_products_is_demo on public.products(is_demo) where is_demo;

-- 2. Account access status ----------------------------------------------------
alter table public.profiles
  add column if not exists is_active boolean not null default true;

create or replace function public.guard_profile_active()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_active is distinct from old.is_active
     and coalesce(auth.role(), 'service_role') <> 'service_role'
     and not public.is_admin() then
    raise exception 'Only an administrator can change account access';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_profile_active() from public, anon, authenticated;

drop trigger if exists guard_profile_active on public.profiles;
create trigger guard_profile_active
  before update on public.profiles
  for each row execute function public.guard_profile_active();

-- 3. Admin-only shop-owner account directory ---------------------------------
create or replace function public.admin_shop_owner_accounts()
returns table (
  owner_id uuid,
  email text,
  full_name text,
  phone text,
  is_active boolean,
  email_confirmed_at timestamptz,
  banned_until timestamptz,
  shop_id uuid,
  shop_name text,
  shop_slug text,
  shop_status text,
  shop_is_demo boolean,
  shop_created_at timestamptz,
  account_created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  return query
  select
    p.id,
    u.email::text,
    p.full_name,
    p.phone,
    coalesce(p.is_active, true),
    u.email_confirmed_at,
    u.banned_until,
    s.id,
    s.name,
    s.slug,
    s.status::text,
    coalesce(s.is_demo, false),
    s.created_at,
    p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  left join lateral (
    select sh.id, sh.name, sh.slug, sh.status, sh.is_demo, sh.created_at
    from public.shops sh
    where sh.owner_id = p.id
    order by sh.is_demo desc, sh.created_at asc
    limit 1
  ) s on true
  where p.role = 'shop_owner'
  order by s.is_demo desc nulls last, p.created_at desc;
end;
$$;

revoke all on function public.admin_shop_owner_accounts() from public, anon;
grant execute on function public.admin_shop_owner_accounts() to authenticated;

-- 4. Admin storage access for managed shop and product imagery ----------------
drop policy if exists shop_assets_admin_write on storage.objects;
create policy shop_assets_admin_write on storage.objects
  for insert
  with check (
    bucket_id in ('product-images', 'shop-images')
    and public.is_admin()
  );

drop policy if exists shop_assets_admin_update on storage.objects;
create policy shop_assets_admin_update on storage.objects
  for update
  using (
    bucket_id in ('product-images', 'shop-images')
    and public.is_admin()
  )
  with check (
    bucket_id in ('product-images', 'shop-images')
    and public.is_admin()
  );

drop policy if exists shop_assets_admin_delete on storage.objects;
create policy shop_assets_admin_delete on storage.objects
  for delete
  using (
    bucket_id in ('product-images', 'shop-images')
    and public.is_admin()
  );

grant execute on function public.is_admin() to anon, authenticated, service_role;

-- 5. Canonical nine customer-facing shop categories --------------------------
insert into public.shop_categories (name, slug, description, image_url, sort_order, is_active)
values
  ('Fresh Fruit & Fruit Bowls', 'fruit-bowls', 'Seasonal fruit and fruit bowls cut fresh to order.', '/images/cat-fruit-bowls.jpg', 1, true),
  ('Healthy Food & Meals', 'healthy-food-meals', 'Balanced meals made with fresh, wholesome ingredients.', '/images/cat-healthy-meals.jpg', 2, true),
  ('Vegetarian Food', 'vegetarian-food', 'Vegetarian bowls, salads and meals prepared to order.', '/images/cat-veg-salads.jpg', 3, true),
  ('Non-Vegetarian Food', 'non-vegetarian-food', 'Lean chicken, egg and protein-forward non-vegetarian dishes.', '/images/cat-nonveg-salads.jpg', 4, true),
  ('Salads', 'salads', 'Crisp greens, vegetables and house dressings.', '/images/cat-veg-salads.jpg', 5, true),
  ('Protein Food', 'protein-foods', 'High-protein bowls and meals built for lasting energy.', '/images/cat-protein-foods.jpg', 6, true),
  ('Fresh Juice & Beverages', 'juices', 'Cold-pressed juices, smoothies and refreshing drinks.', '/images/cat-juices-drinks.jpg', 7, true),
  ('Healthy Snacks', 'healthy-snacks', 'Nuts, seeds, snack boxes and wholesome add-ons.', '/images/cat-snacks-addons.jpg', 8, true),
  ('Custom Food & Bowls', 'custom-food-bowls', 'Build-your-own bowls with your preferred ingredients.', '/images/cat-custom-bowls.jpg', 9, true)
on conflict (slug) do update
set name = excluded.name,
    description = excluded.description,
    image_url = excluded.image_url,
    sort_order = excluded.sort_order,
    is_active = true,
    updated_at = timezone('utc'::text, now());

update public.shop_categories
set is_active = false,
    updated_at = timezone('utc'::text, now())
where slug not in (
  'fruit-bowls',
  'healthy-food-meals',
  'vegetarian-food',
  'non-vegetarian-food',
  'salads',
  'protein-foods',
  'juices',
  'healthy-snacks',
  'custom-food-bowls'
)
and is_active;
