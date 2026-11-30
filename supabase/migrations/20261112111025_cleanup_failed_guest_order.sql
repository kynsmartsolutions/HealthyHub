create or replace function public.delete_failed_public_order(
  p_order_id uuid,
  p_order_number text,
  p_phone text
)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_deleted integer;
begin
  delete from public.orders
  where id = p_order_id
    and upper(btrim(order_number)) = upper(btrim(p_order_number, '# '))
    and regexp_replace(customer_phone, '[^0-9]', '', 'g') = regexp_replace(p_phone, '[^0-9]', '', 'g')
    and order_status = 'placed'
    and created_at > now() - interval '10 minutes';

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$function$;

revoke all on function public.delete_failed_public_order(uuid, text, text) from public;
grant execute on function public.delete_failed_public_order(uuid, text, text) to anon, authenticated, service_role;
