-- Performance follow-ups for the subscription tables.

create index if not exists customer_subscriptions_plan_idx
  on public.customer_subscriptions (plan_id);

drop policy if exists "customer_subscriptions_read" on public.customer_subscriptions;
create policy "customer_subscriptions_read" on public.customer_subscriptions
  for select using (
    public.owns_shop(shop_id)
    or public.is_admin()
    or customer_id = (select auth.uid())
    or (
      customer_phone is not null
      and customer_phone = (select p.phone from public.profiles p where p.id = (select auth.uid()))
    )
  );

drop policy if exists "customer_subscriptions_customer_update" on public.customer_subscriptions;
create policy "customer_subscriptions_customer_update" on public.customer_subscriptions
  for update using (
    customer_id = (select auth.uid())
    or (
      customer_phone is not null
      and customer_phone = (select p.phone from public.profiles p where p.id = (select auth.uid()))
    )
  )
  with check (
    customer_id = (select auth.uid())
    or (
      customer_phone is not null
      and customer_phone = (select p.phone from public.profiles p where p.id = (select auth.uid()))
    )
  );

drop policy if exists "subscription_deliveries_read" on public.subscription_deliveries;
create policy "subscription_deliveries_read" on public.subscription_deliveries
  for select using (
    public.owns_shop(shop_id)
    or public.is_admin()
    or customer_id = (select auth.uid())
    or delivery_boy_id = (select auth.uid())
    or exists (
      select 1 from public.customer_subscriptions cs
      where cs.id = subscription_deliveries.subscription_id
        and cs.customer_phone = (select p.phone from public.profiles p where p.id = (select auth.uid()))
    )
  );

drop policy if exists "subscription_deliveries_rider_update" on public.subscription_deliveries;
create policy "subscription_deliveries_rider_update" on public.subscription_deliveries
  for update using (
    delivery_boy_id = (select auth.uid())
    or public.is_admin()
  )
  with check (
    delivery_boy_id = (select auth.uid())
    or public.is_admin()
  );

drop policy if exists "subscription_payments_read" on public.subscription_payments;
create policy "subscription_payments_read" on public.subscription_payments
  for select using (
    public.owns_shop(shop_id)
    or public.is_admin()
    or customer_id = (select auth.uid())
    or exists (
      select 1 from public.customer_subscriptions cs
      where cs.id = subscription_payments.subscription_id
        and (
          cs.customer_id = (select auth.uid())
          or cs.customer_phone = (select p.phone from public.profiles p where p.id = (select auth.uid()))
        )
    )
  );
