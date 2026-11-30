create or replace function public.admin_delete_announcement(p_announcement_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
  v_message text;
  v_audience text;
  v_admin_name text;
begin
  if not public.is_platform_admin() then
    raise exception 'Unauthorized: Only platform administrators can delete announcements';
  end if;

  select title, message, audience
    into v_title, v_message, v_audience
  from public.admin_announcements
  where id = p_announcement_id;

  if not found then
    return jsonb_build_object('success', false, 'error', 'Announcement not found');
  end if;

  select coalesce(nullif(btrim(full_name), ''), 'Admin')
    into v_admin_name
  from public.admin_users
  where user_id = auth.uid();

  delete from public.notifications
  where type = 'announcement'
    and title = v_title
    and message = v_message
    and coalesce(audience, '') = coalesce(v_audience, '');

  delete from public.shop_notifications
  where type = 'announcement'
    and title = v_title
    and message = v_message;

  delete from public.admin_announcements
  where id = p_announcement_id;

  insert into public.admin_audit_logs (
    admin_id,
    admin_name,
    action_type,
    target_table,
    target_id,
    previous_state,
    notes
  ) values (
    auth.uid(),
    coalesce(v_admin_name, 'Admin'),
    'broadcast_deleted',
    'admin_announcements',
    p_announcement_id::text,
    jsonb_build_object('title', v_title, 'message', v_message, 'audience', v_audience),
    'Broadcast announcement deleted'
  );

  return jsonb_build_object('success', true, 'announcement_id', p_announcement_id);
end;
$$;

revoke all on function public.admin_delete_announcement(uuid) from public;
grant execute on function public.admin_delete_announcement(uuid) to authenticated;
