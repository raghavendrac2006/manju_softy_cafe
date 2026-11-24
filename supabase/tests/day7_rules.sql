-- Day 7 database rules. Run as the database owner: it always ends with an exception so
-- every test row is rolled back. Success message: "ALL DAY 7 RULES PASSED".
do $test$
declare a int; b int; blocked boolean;
begin
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
  perform set_config('role', 'authenticated', true);
  insert into public.bills (id, shop_type) values ('10000000-0000-0000-0000-000000000001', 'snacks');
  insert into public.bills (id, shop_type) values ('10000000-0000-0000-0000-000000000002', 'snacks');
  select bill_number into a from public.bills where id = '10000000-0000-0000-0000-000000000001';
  select bill_number into b from public.bills where id = '10000000-0000-0000-0000-000000000002';
  if a <> 1 or b <> 2 then raise exception 'FAIL bill numbers must start at 1 and increase by one (% then %)', a, b; end if;

  update public.bills set status = 'paid', paid_at = now(), total = 40,
    items = '[{"name":"Samosa","quantity":2,"price":20,"costPerUnit":8}]' where id = '10000000-0000-0000-0000-000000000001';
  update public.bills set status = 'cancelled' where id = '10000000-0000-0000-0000-000000000001';
  if (select count(*) from public.bills where bill_number = 1 and status = 'cancelled') <> 1 then
    raise exception 'FAIL cancelled bill must stay findable by number'; end if;

  blocked := false;
  begin delete from public.bills where id = '10000000-0000-0000-0000-000000000001';
  exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'FAIL owner could delete a bill'; end if;

  insert into public.expenses (id, shop_type, expense_date, amount, category)
    values ('20000000-0000-0000-0000-000000000001', 'snacks', current_date, 10, 'Milk');
  blocked := false;
  begin delete from public.expenses where id = '20000000-0000-0000-0000-000000000001';
  exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'FAIL owner could delete an expense'; end if;

  perform set_config('role', 'postgres', true);
  blocked := false;
  begin delete from public.bills where id = '10000000-0000-0000-0000-000000000001';
  exception when raise_exception then blocked := true; end;
  if not blocked then raise exception 'FAIL privileged bill delete was allowed'; end if;
  blocked := false;
  begin delete from public.expenses where id = '20000000-0000-0000-0000-000000000001';
  exception when raise_exception then blocked := true; end;
  if not blocked then raise exception 'FAIL privileged expense delete was allowed'; end if;

  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
  perform set_config('role', 'authenticated', true);
  if (select count(*) from public.bills) <> 0 or (select count(*) from public.expenses) <> 0 then
    raise exception 'FAIL another user can read bills or expenses'; end if;
  update public.bills set status = 'cancelled' where id = '10000000-0000-0000-0000-000000000002';
  perform set_config('role', 'postgres', true);
  if (select status from public.bills where id = '10000000-0000-0000-0000-000000000002') <> 'open' then
    raise exception 'FAIL another user changed a bill'; end if;

  raise exception 'ALL DAY 7 RULES PASSED';
end $test$;
