-- ============================================================================
-- HealthyHub — Trigger-only functions are not RPC endpoints
-- Idempotent: safe to run multiple times in the Supabase SQL Editor.
-- ============================================================================

revoke execute on function public.handle_order_item_stock() from public, anon, authenticated;
revoke execute on function public.restore_order_stock() from public, anon, authenticated;
revoke execute on function public.protect_review_owner_fields() from public, anon, authenticated;
