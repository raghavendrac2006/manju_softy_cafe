create table public.shops (
  user_id uuid not null default auth.uid(),
  shop_type text not null,
  name text not null check (char_length(name) between 1 and 120),
  upi_id text not null check (char_length(upi_id) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (user_id, shop_type)
);
grant select, insert, update on public.shops to authenticated;
grant all on public.shops to service_role;
alter table public.shops enable row level security;
create policy "Own shops read" on public.shops for select to authenticated using (user_id = auth.uid());
create policy "Own shops insert" on public.shops for insert to authenticated with check (user_id = auth.uid());
create policy "Own shops update" on public.shops for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.items (
  user_id uuid not null default auth.uid(),
  shop_type text not null,
  item_key text not null,
  name text not null,
  price numeric(10,2) not null check (price >= 0),
  buy_price numeric(10,2) check (buy_price >= 0),
  primary key (user_id, shop_type, item_key)
);
grant select, insert, update on public.items to authenticated;
grant all on public.items to service_role;
alter table public.items enable row level security;
create policy "Own items read" on public.items for select to authenticated using (user_id = auth.uid());
create policy "Own items insert" on public.items for insert to authenticated with check (user_id = auth.uid());
create policy "Own items update" on public.items for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.bills (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  shop_type text not null,
  bill_number integer not null default 0,
  status text not null default 'open' check (status in ('open','paid','cancelled')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  cancelled_at timestamptz,
  items jsonb not null default '[]'::jsonb,
  total numeric(12,2) not null default 0 check (total >= 0),
  unique (user_id, shop_type, bill_number)
);
create index bills_user_shop_paid on public.bills (user_id, shop_type, paid_at desc);
grant select, insert, update on public.bills to authenticated;
grant all on public.bills to service_role;
alter table public.bills enable row level security;
create policy "Own bills read" on public.bills for select to authenticated using (user_id = auth.uid());
create policy "Own bills insert" on public.bills for insert to authenticated with check (user_id = auth.uid());
create policy "Own bills update" on public.bills for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.expenses (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  shop_type text not null,
  expense_date date not null,
  amount numeric(12,2) not null check (amount > 0),
  category text not null check (char_length(category) between 1 and 60),
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'active' check (status in ('active','void')),
  created_at timestamptz not null default now(),
  voided_at timestamptz
);
create index expenses_user_shop_date on public.expenses (user_id, shop_type, expense_date desc);
grant select, insert, update on public.expenses to authenticated;
grant all on public.expenses to service_role;
alter table public.expenses enable row level security;
create policy "Own expenses read" on public.expenses for select to authenticated using (user_id = auth.uid());
create policy "Own expenses insert" on public.expenses for insert to authenticated with check (user_id = auth.uid());
create policy "Own expenses update" on public.expenses for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.expense_names (
  user_id uuid not null default auth.uid(),
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  primary key (user_id, name)
);
grant select, insert on public.expense_names to authenticated;
grant all on public.expense_names to service_role;
alter table public.expense_names enable row level security;
create policy "Own names read" on public.expense_names for select to authenticated using (user_id = auth.uid());
create policy "Own names insert" on public.expense_names for insert to authenticated with check (user_id = auth.uid());

-- Sequential bill numbers per owner and shop, assigned when the bill row is created.
create function public.assign_bill_number() returns trigger language plpgsql set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text || ':' || new.shop_type));
  select coalesce(max(b.bill_number), 0) + 1 into new.bill_number
    from public.bills b where b.user_id = new.user_id and b.shop_type = new.shop_type;
  return new;
end $$;
create trigger bills_number before insert on public.bills for each row execute function public.assign_bill_number();

create function public.guard_bill_update() returns trigger language plpgsql set search_path = public as $$
begin
  if new.id <> old.id or new.user_id <> old.user_id or new.shop_type <> old.shop_type
     or new.bill_number <> old.bill_number or new.created_at <> old.created_at then
    raise exception 'Bill identity cannot change';
  end if;
  if old.status = 'cancelled' then
    if new.status <> 'cancelled' or new.items <> old.items or new.total <> old.total
       or new.paid_at is distinct from old.paid_at or new.cancelled_at is distinct from old.cancelled_at then
      raise exception 'Cancelled bills cannot change';
    end if;
  elsif old.status = 'paid' then
    if new.status = 'open' then raise exception 'Paid bills cannot reopen'; end if;
    if new.items <> old.items or new.total <> old.total or new.paid_at is distinct from old.paid_at then
      raise exception 'Paid bills cannot be edited';
    end if;
    if new.status = 'cancelled' and new.cancelled_at is null then new.cancelled_at := now(); end if;
  else
    if new.status = 'paid' and (new.paid_at is null or new.total <= 0 or jsonb_array_length(new.items) = 0) then
      raise exception 'A paid bill needs items, a total and a payment time';
    end if;
    if new.status = 'cancelled' and new.cancelled_at is null then new.cancelled_at := now(); end if;
  end if;
  return new;
end $$;
create trigger bills_guard before update on public.bills for each row execute function public.guard_bill_update();

create function public.guard_expense_update() returns trigger language plpgsql set search_path = public as $$
begin
  if new.id <> old.id or new.user_id <> old.user_id or new.shop_type <> old.shop_type
     or new.expense_date <> old.expense_date or new.amount <> old.amount or new.category <> old.category
     or new.note <> old.note or new.created_at <> old.created_at then
    raise exception 'Expenses cannot be edited; void them instead';
  end if;
  if old.status = 'void' and new.status <> 'void' then raise exception 'Void expenses cannot be restored'; end if;
  if new.status = 'void' and new.voided_at is null then new.voided_at := now(); end if;
  return new;
end $$;
create trigger expenses_guard before update on public.expenses for each row execute function public.guard_expense_update();

create function public.prevent_hard_delete() returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'Records are never deleted; cancel or void them instead';
end $$;
create trigger bills_no_delete before delete on public.bills for each row execute function public.prevent_hard_delete();
create trigger expenses_no_delete before delete on public.expenses for each row execute function public.prevent_hard_delete();