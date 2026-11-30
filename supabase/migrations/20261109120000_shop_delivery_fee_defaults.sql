alter table public.shops alter column delivery_fee set default 40;
alter table public.shops alter column free_delivery_above set default 499;

update public.shops set delivery_fee = 40 where delivery_fee = 0;
update public.shops set free_delivery_above = 499 where free_delivery_above = 0;
