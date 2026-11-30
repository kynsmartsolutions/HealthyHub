-- ============================================================================
-- HealthyHub — Shop owners can record manual stock adjustments
-- Idempotent: safe to run multiple times in the Supabase SQL Editor.
-- ============================================================================

drop policy if exists "stock_history_owner_insert" on public.stock_history;
create policy "stock_history_owner_insert" on public.stock_history
  for insert to authenticated
  with check (public.owns_shop(shop_id) or public.is_admin());
