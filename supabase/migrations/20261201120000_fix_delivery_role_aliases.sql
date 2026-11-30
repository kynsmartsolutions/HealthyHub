create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_role text;
  assigned_role public.user_role;
begin
  raw_role := lower(trim(coalesce(new.raw_user_meta_data->>'role', '')));

  if raw_role = 'shop_owner' then
    assigned_role := 'shop_owner';
  elsif raw_role in ('delivery', 'delivery_partner', 'delivery_boy', 'rider') then
    assigned_role := 'delivery';
  else
    assigned_role := 'customer';
  end if;

  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'user'), '@', 1)),
    new.raw_user_meta_data->>'phone',
    assigned_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

update auth.users
set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'delivery')
where lower(trim(coalesce(raw_user_meta_data->>'role', ''))) in ('delivery_partner', 'delivery_boy', 'rider');

update public.profiles p
set role = 'delivery'
from auth.users u
where p.id = u.id
  and p.role <> 'delivery'
  and lower(trim(coalesce(u.raw_user_meta_data->>'role', ''))) in ('delivery', 'delivery_partner', 'delivery_boy', 'rider');

select set_config('app.delivery_profile_sync', 'on', true);

insert into public.delivery_profiles (
  user_id,
  full_name,
  phone,
  email,
  vehicle_number,
  verification_status,
  is_approved
)
select
  p.id,
  coalesce(nullif(btrim(p.full_name), ''), split_part(coalesce(p.email, 'rider'), '@', 1)),
  coalesce(p.phone, ''),
  coalesce(p.email, ''),
  '',
  'Incomplete Profile',
  false
from public.profiles p
where p.role = 'delivery'
  and not exists (
    select 1 from public.delivery_profiles dp where dp.user_id = p.id
  )
on conflict (user_id) do nothing;

select set_config('app.delivery_profile_sync', 'off', true);

drop trigger if exists on_delivery_user_created on public.profiles;
create trigger on_delivery_user_created
  after insert or update of role on public.profiles
  for each row execute function public.handle_new_delivery_profile();
