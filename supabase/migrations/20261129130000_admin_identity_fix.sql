drop index if exists public.profiles_email_lower_uidx;

create unique index if not exists profiles_email_role_lower_uidx on public.profiles (lower(email), role);
