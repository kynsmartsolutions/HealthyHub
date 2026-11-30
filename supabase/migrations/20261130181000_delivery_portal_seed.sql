insert into public.shops (
  name,
  slug,
  locality,
  address,
  phone,
  latitude,
  longitude,
  city,
  district,
  state,
  pincode,
  status,
  verification_status,
  opening_hours,
  is_accepting_orders,
  estimated_prep_time_minutes
)
values
  (
    'Fresh Farm Organic Store',
    'fresh-farm-organic-store',
    'Gudipalli Main Road',
    'Gudipalli Main Road, Kuppam Mandal, Chittoor District, AP - 517425',
    '+91 94401 23456',
    12.7533,
    78.3611,
    'Kuppam',
    'Chittoor',
    'Andhra Pradesh',
    '517425',
    'approved',
    'Approved',
    '07:00 AM - 09:30 PM',
    true,
    15
  ),
  (
    'Sri Lakshmi Millets & Groceries',
    'sri-lakshmi-millets-groceries',
    'Kuppam Bypass',
    'Near RTC Bus Station, Kuppam Bypass Road, Kuppam, AP - 517425',
    '+91 94402 34567',
    12.7485,
    78.3688,
    'Kuppam',
    'Chittoor',
    'Andhra Pradesh',
    '517425',
    'approved',
    'Approved',
    '07:30 AM - 10:00 PM',
    true,
    20
  ),
  (
    'Green Leaf Dairy & Naturals',
    'green-leaf-dairy-naturals',
    'Chittoor Road',
    'Opposite Market Yard, Chittoor Road, Kuppam, AP - 517425',
    '+91 94403 45678',
    12.7562,
    78.3742,
    'Kuppam',
    'Chittoor',
    'Andhra Pradesh',
    '517425',
    'approved',
    'Approved',
    '06:00 AM - 09:00 PM',
    true,
    10
  )
on conflict (slug) do nothing;

with seed_orders (
  shop_slug,
  order_number,
  customer_name,
  customer_phone,
  delivery_address,
  locality,
  pincode,
  total_amount,
  payment_method,
  payment_status,
  delivery_latitude,
  delivery_longitude,
  distance_km,
  rider_payout_amount
) as (
  values
    (
      'fresh-farm-organic-store',
      'HH-1042',
      'Satheesh M',
      '9123456789',
      'Vepamanukothuru, Gudipalli',
      'Gudipalli',
      '517425',
      360,
      'online',
      'completed',
      12.7420,
      78.3510,
      3.2,
      45
    ),
    (
      'green-leaf-dairy-naturals',
      'HH-1043',
      'Anitha Devi',
      '9848123456',
      'Near Bus Stand, Kuppam',
      'Kuppam Town',
      '517425',
      590,
      'online',
      'completed',
      12.7505,
      78.3675,
      2.4,
      40
    ),
    (
      'sri-lakshmi-millets-groceries',
      'HH-1041',
      'Prasad Rao',
      '9701234567',
      'Shanthipuram Road, Kuppam',
      'Shanthipuram',
      '517425',
      275,
      'cod',
      'pending',
      12.7390,
      78.3750,
      3.5,
      35
    )
)
insert into public.orders (
  order_number,
  shop_id,
  customer_name,
  customer_phone,
  delivery_address,
  locality,
  pincode,
  total_amount,
  items_total,
  gross_amount,
  tax_amount,
  discount_amount,
  payment_method,
  payment_status,
  order_status,
  delivery_latitude,
  delivery_longitude,
  distance_km,
  commission_amount,
  net_amount,
  rider_payout_amount,
  delivery_otp,
  created_at,
  updated_at
)
select
  seed.order_number,
  shops.id,
  seed.customer_name,
  seed.customer_phone,
  seed.delivery_address,
  seed.locality,
  seed.pincode,
  seed.total_amount,
  seed.total_amount,
  seed.total_amount,
  0,
  0,
  seed.payment_method,
  seed.payment_status,
  case when seed.order_number = 'HH-1041' then 'preparing'::public.order_status else 'ready_for_pickup'::public.order_status end,
  seed.delivery_latitude,
  seed.delivery_longitude,
  seed.distance_km,
  round(seed.total_amount * 0.1, 2),
  round(seed.total_amount * 0.9, 2),
  seed.rider_payout_amount,
  '1234',
  now(),
  now()
from seed_orders seed
join public.shops shops on shops.slug = seed.shop_slug
where not exists (
  select 1 from public.orders existing where existing.order_number = seed.order_number
);

update public.orders
set
  order_status = case order_number when 'HH-1041' then 'preparing'::public.order_status else 'ready_for_pickup'::public.order_status end,
  updated_at = now()
where order_number in ('HH-1041', 'HH-1042', 'HH-1043')
  and order_status = 'placed';
