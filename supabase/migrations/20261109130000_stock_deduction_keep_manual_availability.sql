create or replace function public.handle_order_item_stock()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_product public.products%rowtype;
  v_prev integer;
  v_new integer;
  v_owner uuid;
begin
  if new.product_id is null then
    return new;
  end if;

  select * into v_product from public.products where id::text = new.product_id for update;
  if not found then
    return new;
  end if;

  v_prev := v_product.stock_quantity;
  v_new := greatest(0, v_prev - coalesce(new.quantity, 0));

  update public.products
    set stock_quantity = v_new
    where id = v_product.id;

  insert into public.stock_history
    (shop_id, product_id, change_type, quantity_delta, previous_stock, new_stock, reason, actor_id)
  values
    (v_product.shop_id, v_product.id, 'order_deduction', -coalesce(new.quantity, 0), v_prev, v_new,
     'Order ' || coalesce(new.order_id::text, ''), auth.uid());

  if v_new <= v_product.low_stock_threshold and v_prev > v_product.low_stock_threshold then
    select owner_id into v_owner from public.shops where id = v_product.shop_id;
    insert into public.notifications (user_id, shop_id, order_id, type, title, message, audience)
    values (v_owner, v_product.shop_id, new.order_id, 'system', 'Low stock alert',
      v_product.name || ' is down to ' || v_new || ' ' || v_product.stock_unit || '.', 'shop_owner');
  end if;

  return new;
end;
$function$;
