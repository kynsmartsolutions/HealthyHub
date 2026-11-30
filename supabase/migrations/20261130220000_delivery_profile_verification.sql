alter table public.delivery_profiles
  add column if not exists email text,
  add column if not exists address text,
  add column if not exists city text,
  add column if not exists district text,
  add column if not exists pincode text,
  add column if not exists preferred_zone text,
  add column if not exists driving_license_number text,
  add column if not exists license_expiry_date date,
  add column if not exists rc_number text,
  add column if not exists driving_license_url text,
  add column if not exists rc_doc_url text,
  add column if not exists aadhaar_doc_url text,
  add column if not exists selfie_url text,
  add column if not exists verification_status text not null default 'Incomplete Profile'
    check (verification_status in ('Incomplete Profile', 'Pending Admin Approval', 'Approved', 'Rejected')),
  add column if not exists verification_notes text,
  add column if not exists rejection_reason text,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

create index if not exists idx_delivery_profiles_verification_status
  on public.delivery_profiles(verification_status);

update public.delivery_profiles
set verification_status = case when is_approved then 'Approved' else 'Incomplete Profile' end
where verification_status is null or verification_status = 'Incomplete Profile';

create or replace function public.delivery_profile_is_complete(p_profile public.delivery_profiles)
returns boolean
language sql
stable
set search_path = public
as $$
  select
    coalesce(btrim(p_profile.full_name), '') <> ''
    and coalesce(btrim(p_profile.phone), '') <> ''
    and coalesce(btrim(p_profile.email), '') <> ''
    and coalesce(btrim(p_profile.address), '') <> ''
    and coalesce(btrim(p_profile.city), '') <> ''
    and coalesce(btrim(p_profile.pincode), '') <> ''
    and coalesce(btrim(p_profile.vehicle_type), '') <> ''
    and coalesce(btrim(p_profile.vehicle_number), '') <> ''
    and coalesce(btrim(p_profile.driving_license_number), '') <> ''
    and p_profile.license_expiry_date is not null
    and coalesce(btrim(p_profile.rc_number), '') <> ''
    and coalesce(btrim(p_profile.driving_license_url), '') <> ''
    and coalesce(btrim(p_profile.rc_doc_url), '') <> ''
    and coalesce(btrim(p_profile.aadhaar_doc_url), '') <> ''
    and coalesce(btrim(p_profile.selfie_url), '') <> '';
$$;

create or replace function public.guard_delivery_verification_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_platform_admin()
    or public.is_service_role()
    or coalesce(current_setting('app.delivery_profile_sync', true), '') = 'on' then
    new.is_approved := new.verification_status = 'Approved';
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.verification_status := 'Incomplete Profile';
    new.is_approved := false;
    return new;
  end if;

  if old.verification_status = 'Approved' then
    raise exception 'Approved delivery profiles cannot be edited by the rider';
  end if;

  new.verification_status := old.verification_status;
  new.is_approved := old.is_approved;
  new.verification_notes := old.verification_notes;
  new.rejection_reason := old.rejection_reason;
  new.reviewed_by := old.reviewed_by;
  new.reviewed_at := old.reviewed_at;
  return new;
end;
$$;

drop trigger if exists delivery_profiles_verification_guard on public.delivery_profiles;
create trigger delivery_profiles_verification_guard
  before insert or update on public.delivery_profiles
  for each row execute function public.guard_delivery_verification_status();

create or replace function public.handle_new_delivery_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    if new.role::text <> 'delivery' then
    return new;
  end if;
 if;

  perform set_config('app.delivery_profile_sync', 'on', true);
  insert into public.delivery_profiles (
    user_id,
    full_name,
    phone,
    email,
    vehicle_number,
    verification_status,
    is_approved
  ) values (
    new.id,
    coalesce(new.full_name, ''),
    coalesce(new.phone, ''),
    coalesce(new.email, ''),
    '',
    'Incomplete Profile',
    false
  )
  on conflict (user_id) do nothing;
  perform set_config('app.delivery_profile_sync', 'off', true);
  return new;
end;
$$;

drop trigger if exists on_delivery_user_created on public.profiles;
create trigger on_delivery_user_created
  after insert on public.profiles
  for each row execute function public.handle_new_delivery_profile();

create or replace function public.delivery_save_profile(p_fields jsonb, p_submit boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before public.delivery_profiles%rowtype;
  v_after public.delivery_profiles%rowtype;
  v_expiry text;
begin
  if auth.uid() is null then
    raise exception 'Sign in required';
  end if;

  select * into v_before
  from public.delivery_profiles
  where user_id = auth.uid()
  for update;

  if not found then
    raise exception 'Delivery partner profile not found';
  end if;

  if v_before.verification_status = 'Approved' then
    raise exception 'Approved delivery profiles cannot be edited';
  end if;

  v_expiry := nullif(btrim(coalesce(p_fields->>'licenseExpiryDate', '')), '');

  perform set_config('app.delivery_profile_sync', 'on', true);
  update public.delivery_profiles
  set
    full_name = coalesce(p_fields->>'fullName', full_name),
    phone = coalesce(p_fields->>'phone', phone),
    email = coalesce(p_fields->>'email', email),
    address = coalesce(p_fields->>'address', address),
    city = coalesce(p_fields->>'city', city),
    district = coalesce(p_fields->>'district', district),
    pincode = coalesce(p_fields->>'pincode', pincode),
    preferred_zone = coalesce(p_fields->>'preferredZone', preferred_zone),
    vehicle_type = coalesce(p_fields->>'vehicleType', vehicle_type),
    vehicle_number = coalesce(p_fields->>'vehicleNumber', vehicle_number),
    driving_license_number = coalesce(p_fields->>'drivingLicenseNumber', driving_license_number),
    license_expiry_date = case
      when v_expiry is null then license_expiry_date
      else v_expiry::date
    end,
    rc_number = coalesce(p_fields->>'rcNumber', rc_number),
    driving_license_url = coalesce(p_fields->>'drivingLicenseUrl', driving_license_url),
    rc_doc_url = coalesce(p_fields->>'rcDocUrl', rc_doc_url),
    aadhaar_doc_url = coalesce(p_fields->>'aadhaarDocUrl', aadhaar_doc_url),
    selfie_url = coalesce(p_fields->>'selfieUrl', selfie_url),
    updated_at = now()
  where user_id = auth.uid()
  returning * into v_after;

  if p_submit then
    if not public.delivery_profile_is_complete(v_after) then
      perform set_config('app.delivery_profile_sync', 'off', true);
      raise exception 'Complete every mandatory field and upload all required documents before submitting';
    end if;

    update public.delivery_profiles
    set verification_status = 'Pending Admin Approval',
        rejection_reason = null,
        is_approved = false,
        updated_at = now()
    where user_id = auth.uid()
    returning * into v_after;
  end if;
  perform set_config('app.delivery_profile_sync', 'off', true);

  return jsonb_build_object(
    'success', true,
    'status', v_after.verification_status,
    'complete', public.delivery_profile_is_complete(v_after)
  );
end;
$$;

create or replace function public.delivery_review_profile(
  p_rider_id uuid,
  p_decision text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.delivery_profiles%rowtype;
  v_admin_name text;
  v_status text;
begin
  if not public.is_platform_admin() then
    raise exception 'Unauthorized: Only platform administrators can review delivery profiles';
  end if;

  if p_decision not in ('approve', 'reject') then
    raise exception 'Invalid review decision';
  end if;

  select * into v_profile
  from public.delivery_profiles
  where user_id = p_rider_id
  for update;

  if not found then
    raise exception 'Delivery partner profile not found';
  end if;

  if v_profile.verification_status <> 'Pending Admin Approval' then
    raise exception 'Only pending delivery profiles can be reviewed';
  end if;

  if p_decision = 'approve' and not public.delivery_profile_is_complete(v_profile) then
    raise exception 'Cannot approve an incomplete delivery profile';
  end if;

  if p_decision = 'reject' and coalesce(btrim(p_reason), '') = '' then
    raise exception 'A rejection reason is required';
  end if;

  v_status := case when p_decision = 'approve' then 'Approved' else 'Rejected' end;

  select coalesce(full_name, 'Admin') into v_admin_name
  from public.admin_users
  where user_id = auth.uid();
  v_admin_name := coalesce(v_admin_name, 'Admin');

  perform set_config('app.delivery_profile_sync', 'on', true);
  update public.delivery_profiles
  set verification_status = v_status,
      is_approved = p_decision = 'approve',
      rejection_reason = case when p_decision = 'reject' then btrim(p_reason) else null end,
      verification_notes = nullif(btrim(p_reason), ''),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  where user_id = p_rider_id;
  perform set_config('app.delivery_profile_sync', 'off', true);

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
    'review_delivery_profile',
    'delivery_profiles',
    p_rider_id::text,
    jsonb_build_object('status', v_status, 'reason', nullif(btrim(p_reason), '')),
    'Delivery profile ' || p_decision || 'd'
  );

  insert into public.notifications (user_id, type, title, message, audience)
  values (
    p_rider_id,
    'system',
    case when p_decision = 'approve' then 'Delivery profile approved' else 'Delivery profile rejected' end,
    case when p_decision = 'approve'
      then 'Your delivery partner profile is approved. You can now go online and accept assignments.'
      else 'Your delivery partner profile was rejected. Reason: ' || btrim(p_reason)
    end,
    'delivery'
  );

  return jsonb_build_object('success', true, 'status', v_status);
end;
$$;

alter function public.advance_delivery_assignment(uuid, text, text, text)
  rename to advance_delivery_assignment_internal;
revoke all on function public.advance_delivery_assignment_internal(uuid, text, text, text)
  from public, anon, authenticated;

create or replace function public.advance_delivery_assignment(
  p_order_id uuid,
  p_action text,
  p_otp text default null,
  p_failure_reason text default null
)
returns public.delivery_assignments
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in required';
  end if;

  if not public.is_approved_delivery_partner() then

    raise exception 'Your delivery profile is not approved. Assignments are unavailable.';
  end if;

  return public.advance_delivery_assignment_internal(p_order_id, p_action, p_otp, p_failure_reason);
end;
$$;

revoke all on function public.advance_delivery_assignment(uuid, text, text, text) from anon;
grant execute on function public.advance_delivery_assignment(uuid, text, text, text) to authenticated;
grant execute on function public.delivery_save_profile(jsonb, boolean) to authenticated;
grant execute on function public.delivery_review_profile(uuid, text, text) to authenticated;

drop policy if exists "delivery_documents_owner_write" on storage.objects;
create policy "delivery_documents_owner_write"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.delivery_profiles where user_id = auth.uid())
  );

drop policy if exists "delivery_documents_owner_read" on storage.objects;
create policy "delivery_documents_owner_read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "delivery_documents_owner_update" on storage.objects;
create policy "delivery_documents_owner_update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "delivery_documents_owner_delete" on storage.objects;
create policy "delivery_documents_owner_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
