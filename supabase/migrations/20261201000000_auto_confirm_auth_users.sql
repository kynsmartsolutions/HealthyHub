create or replace function public.auto_confirm_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.email is not null and new.email_confirmed_at is null then
    update auth.users
    set email_confirmed_at = now()
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_auto_confirm on auth.users;
create trigger on_auth_user_auto_confirm
  after insert on auth.users
  for each row execute function public.auto_confirm_auth_user();

update auth.users
set email_confirmed_at = now()
where email is not null
  and email_confirmed_at is null;
