drop policy if exists orders_insert_public on public.orders;
drop policy if exists order_items_insert_recent_order on public.order_items;

create index if not exists orders_customer_id_idx on public.orders (customer_id);
create index if not exists notifications_order_id_idx on public.notifications (order_id);
create index if not exists order_events_shop_id_idx on public.order_events (shop_id);
create index if not exists delivery_assignments_shop_id_idx on public.delivery_assignments (shop_id);
create index if not exists complaints_order_id_idx on public.complaints (order_id);
create index if not exists refunds_order_id_idx on public.refunds (order_id);
create index if not exists support_tickets_order_id_idx on public.support_tickets (order_id);
create index if not exists support_tickets_customer_id_idx on public.support_tickets (customer_id);
create index if not exists platform_ledger_delivery_boy_id_idx on public.platform_ledger (delivery_boy_id);
