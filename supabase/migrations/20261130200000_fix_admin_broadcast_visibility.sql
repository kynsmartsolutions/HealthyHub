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
  v_count integer := 0;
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
  -- Fan out one notification per targeted shop so the selected audience can see it.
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

    get diagnostics v_count = row_count;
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
    jsonb_build_object('title', p_title, 'audience', p_audience, 'priority', p_priority, 'shops_notified', v_count),
    'Announcement broadcasted to ' || p_audience
  );

  return jsonb_build_object(
    'success', true,
    'announcement_id', v_announcement_id,
    'shops_notified', v_count
  );
end;
$$;

grant execute on function public.admin_broadcast_announcement(text, text, text, text) to authenticated;

-- Make broadcasts sent before this fix visible in the shop owner inbox.
insert into public.notifications (
  user_id,
  shop_id,
  type,
  title,
  message,
  audience,
  is_read,
  created_at
)
select
  s.owner_id,
  sn.shop_id,
  'announcement',
  sn.title,
  sn.message,
  coalesce(aa.audience, 'all_shops'),
  sn.is_read,
  sn.created_at
from public.shop_notifications sn
join public.shops s on s.id = sn.shop_id
left join public.admin_announcements aa
  on aa.title = sn.title and aa.message = sn.message
where sn.type = 'announcement'
  and not exists (
    select 1
    from public.notifications n
    where n.shop_id = sn.shop_id
      and n.type = 'announcement'
      and n.title = sn.title
      and n.message = sn.message
  );
