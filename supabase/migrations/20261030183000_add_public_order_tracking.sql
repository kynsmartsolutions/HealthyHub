create or replace function public.get_public_order_tracking(
  p_order_number text,
  p_phone text
)
returns table (
  order_status text,
  order_created_at timestamptz,
  order_updated_at timestamptz,
  delivery_status text,
  picked_up_at timestamptz,
  delivered_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    o.order_status::text,
    o.created_at,
    o.updated_at,
    da.status::text,
    coalesce(da.picked_up_at, o.picked_up_at),
    coalesce(da.delivered_at, o.completed_at)
  from public.orders o
  left join lateral (
    select d.status, d.picked_up_at, d.delivered_at
    from public.delivery_assignments d
    where d.order_id = o.id
    order by d.assigned_at desc
    limit 1
  ) da on true
  where o.order_number = btrim(p_order_number)
    and regexp_replace(o.customer_phone, '\D', '', 'g') = regexp_replace(p_phone, '\D', '', 'g')
  limit 1;
$$;

revoke all on function public.get_public_order_tracking(text, text) from public;
grant execute on function public.get_public_order_tracking(text, text) to anon, authenticated;
