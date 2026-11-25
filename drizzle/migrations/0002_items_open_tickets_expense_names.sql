alter table public.items add column emoji text not null default '🍦', add column archived boolean not null default false, add column in_grid boolean not null default true, add column grid_order integer not null default 0;
alter table public.bills add column draft_quantities jsonb not null default '{}'::jsonb;
alter table public.expenses add column name text not null default '';
alter table public.expense_names add column last_amount numeric not null default 0, add column category text not null default 'Other', add column usage_count integer not null default 0, add column total_spent numeric not null default 0;
create or replace function public.sync_expense_name() returns trigger language plpgsql security definer set search_path = public as $$
declare latest public.expenses;
begin
 if new.name = '' then return new; end if;
 select * into latest from public.expenses where user_id = new.user_id and lower(name) = lower(new.name) and status = 'active' order by created_at desc limit 1;
 insert into public.expense_names (user_id,name,last_amount,category,usage_count,total_spent)
 values (new.user_id,new.name,coalesce(latest.amount,0),coalesce(latest.category,new.category),
 (select count(*) from public.expenses where user_id = new.user_id and lower(name)=lower(new.name) and status='active'),
 (select coalesce(sum(amount),0) from public.expenses where user_id = new.user_id and lower(name)=lower(new.name) and status='active'))
 on conflict (user_id,name) do update set last_amount=excluded.last_amount,category=excluded.category,usage_count=excluded.usage_count,total_spent=excluded.total_spent;
 return new;
end $$;
create trigger expenses_name_stats after insert or update on public.expenses for each row execute function public.sync_expense_name();
create or replace function public.guard_expense_update() returns trigger language plpgsql set search_path = public as $$
begin
 if new.id <> old.id or new.user_id <> old.user_id or new.shop_type <> old.shop_type or new.expense_date <> old.expense_date or new.amount <> old.amount or new.category <> old.category or new.note <> old.note or new.name <> old.name or new.created_at <> old.created_at then raise exception 'Expenses cannot be edited; void them instead'; end if;
 if old.status='void' and new.status<>'void' then raise exception 'Void expenses cannot be restored'; end if;
 if new.status='void' and new.voided_at is null then new.voided_at:=now(); end if;
 return new;
end $$;