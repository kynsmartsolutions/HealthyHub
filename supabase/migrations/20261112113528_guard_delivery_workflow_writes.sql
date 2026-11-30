create or replace function public.guard_rider_order_write()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if coalesce(current_setting('app.order_sync', true), '') = 'on' then
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;

  if old.delivery_boy_id = auth.uid() and not public.owns_shop(old.shop_id) then
    raise exception 'Delivery status updates must use the delivery workflow.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create or replace function public.guard_rider_assignment_write()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if coalesce(current_setting('app.delivery_sync', true), '') = 'on' then
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;

  if old.delivery_boy_id = auth.uid() then
    if exists (
      select 1 from public.orders o
      where o.id = old.order_id and public.owns_shop(o.shop_id)
    ) then
      return new;
    end if;
    raise exception 'Delivery assignment updates must use the delivery workflow.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_rider_order_write on public.orders;
create trigger guard_rider_order_write
  before update on public.orders
  for each row execute function public.guard_rider_order_write();

drop trigger if exists guard_rider_assignment_write on public.delivery_assignments;
create trigger guard_rider_assignment_write
  before update on public.delivery_assignments
  for each row execute function public.guard_rider_assignment_write();

revoke all on function public.guard_rider_order_write() from public, anon, authenticated;
revoke all on function public.guard_rider_assignment_write() from public, anon, authenticated;
