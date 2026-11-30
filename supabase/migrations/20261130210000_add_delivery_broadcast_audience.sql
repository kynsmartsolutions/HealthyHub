alter table public.admin_announcements drop constraint if exists admin_announcements_audience_check;

alter table public.admin_announcements
  add constraint admin_announcements_audience_check
  check (audience in ('all_shops', 'approved_shops', 'customers', 'delivery', 'all'));

create or replace function public.admin_broadcast_announcement(
  p_title text,
  p_message text,
  p_audience text default 'all',
  p_priority text default 'info'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_announcement_id uuid;
  v_shop_count integer := 0;
  v_rider_count integer := 0;
  v_admin_name text;
begin
  if not public.is_platform_admin() then
    raise exception 'Unauthorized: Only platform administrators can broadcast announcements';
  end if;

  insert into public.admin_announcements (
    title,
    message,
    audience,
    priority,
    created_by
  ) values (
    p_title,
    p_message,
    p_audience,
    p_priority,
    auth.uid()
  ) returning id into v_announcement_id;

  select coalesce(full_name, 'Admin')
  into v_admin_name
  from public.admin_users
  where user_id = auth.uid();

  -- Shop owner inboxes read public.notifications, not public.shop_notifications.
  if p_audience in ('all', 'all_shops', 'approved_shops') then
    insert into public.notifications (
      user_id,
      shop_id,
      type,
      title,
      message,
      audience,
      is_read
    )
    select
      s.owner_id,
      s.id,
      'announcement',
      p_title,
      p_message,
      p_audience,
      false
    from public.shops s
    where (p_audience <> 'approved_shops' or s.verification_status = 'Approved');

    get diagnostics v_shop_count = row_count;
  end if;

  -- Delivery partners read the platform announcement banner in their portal.
  -- Count approved riders here so the admin sees an accurate delivery total.
  if p_audience in ('all', 'delivery') then
    select count(*)
    into v_rider_count
    from public.delivery_profiles
    where is_approved = true;
  end if;

  insert into public.admin_audit_logs (
    admin_id,
    admin_name,
    action_type,
    target_table,
    target_id,
    new_state,
    notes
  ) values (
    auth.uid(),
    v_admin_name,
    'broadcast_announcement',
    'admin_announcements',
    v_announcement_id::text,
    jsonb_build_object(
      'title', p_title,
      'audience', p_audience,
      'priority', p_priority,
      'shops_notified', v_shop_count,
      'delivery_notified', v_rider_count,
      'recipients_notified', v_shop_count + v_rider_count
    ),
    'Announcement broadcasted to ' || p_audience
  );

  return jsonb_build_object(
    'success', true,
    'announcement_id', v_announcement_id,
    'shops_notified', v_shop_count,
    'delivery_notified', v_rider_count,
    'recipients_notified', v_shop_count + v_rider_count
  );
end;
$$;

grant execute on function public.admin_broadcast_announcement(text, text, text, text) to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'admin_announcements'
  ) then
    alter publication supabase_realtime add table public.admin_announcements;
  end if;
end $$;
