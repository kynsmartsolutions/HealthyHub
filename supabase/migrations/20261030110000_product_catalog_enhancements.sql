-- Additive product catalogue fields for the HealthyHub shop owner Products section.
-- Existing columns and records are preserved; every new column is nullable or has a safe default.

alter table public.products
  add column if not exists sku text,
  add column if not exists short_description text,
  add column if not exists detailed_description text,
  add column if not exists food_type text not null default 'vegetarian',
  add column if not exists additional_images text[] not null default '{}',
  add column if not exists ingredient_details jsonb not null default '[]'::jsonb,
  add column if not exists toppings text[] not null default '{}',
  add column if not exists addons text[] not null default '{}',
  add column if not exists dressings text[] not null default '{}',
  add column if not exists total_bowl_weight numeric(10, 2),
  add column if not exists allergens text[] not null default '{}',
  add column if not exists fiber numeric(6, 1),
  add column if not exists sugar numeric(6, 1),
  add column if not exists sizes jsonb not null default '[]'::jsonb,
  add column if not exists stock_unit text not null default 'portion',
  add column if not exists daily_prep_limit integer,
  add column if not exists low_stock_threshold integer not null default 5,
  add column if not exists prep_time_minutes integer,
  add column if not exists freshness_info text,
  add column if not exists best_before text,
  add column if not exists availability_schedule jsonb not null default '{}'::jsonb,
  add column if not exists packaging_type text,
  add column if not exists container_size text,
  add column if not exists packaging_charges numeric(10, 2) not null default 0,
  add column if not exists storage_instructions text,
  add column if not exists shelf_life text,
  add column if not exists dietary_tags text[] not null default '{}',
  add column if not exists is_featured boolean not null default false,
  add column if not exists is_new_arrival boolean not null default false,
  add column if not exists is_best_seller boolean not null default false,
  add column if not exists category_details jsonb not null default '{}'::jsonb;

do $$
begin
  alter table public.products
    add constraint products_food_type_check
    check (food_type in ('vegetarian', 'non-vegetarian', 'vegan', 'eggetarian'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.products
    add constraint products_low_stock_threshold_check
    check (low_stock_threshold >= 0);
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.products
    add constraint products_packaging_charges_check
    check (packaging_charges >= 0);
exception
  when duplicate_object then null;
end $$;

create unique index if not exists products_shop_sku_unique
  on public.products (shop_id, upper(btrim(sku)))
  where sku is not null and btrim(sku) <> '';

create index if not exists idx_products_featured on public.products(shop_id, is_featured) where is_featured;
create index if not exists idx_products_dietary_tags on public.products using gin(dietary_tags);

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'Product images owner update'
  ) then
    create policy "Product images owner update" on storage.objects
      for update using (bucket_id = 'product-images' and owner = auth.uid());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'Product images owner delete'
  ) then
    create policy "Product images owner delete" on storage.objects
      for delete using (bucket_id = 'product-images' and owner = auth.uid());
  end if;
end $$;

comment on column public.products.ingredient_details is 'JSON array of {name, quantity, unit} ingredient rows';
comment on column public.products.sizes is 'JSON array of {label, weight, price} bowl size options';
comment on column public.products.category_details is 'JSON object for category-specific product fields';
comment on column public.products.availability_schedule is 'JSON object with days, from and to availability windows';
