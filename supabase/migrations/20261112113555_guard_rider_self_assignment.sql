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

  if (old.delivery_boy_id = auth.uid() or new.delivery_boy_id = auth.uid())
     and not public.owns_shop(old.shop_id) then
    raise exception 'Delivery status updates must use the delivery workflow.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;
