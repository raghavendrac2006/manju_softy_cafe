-- Every test write is rolled back by the final success exception.
do $test$
declare n numeric; c bigint;
begin
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}',true);
  perform set_config('role','authenticated',true);
  insert into public.items (shop_type,item_key,name,price,emoji) values ('snacks','day8-test','Test Cone',40,'🍦');
  insert into public.bills (id,shop_type) values ('80000000-0000-4000-8000-000000000001','snacks');
  update public.bills set draft_quantities='{"day8-test":2}',items='[{"id":"day8-test","name":"Test Cone","price":40}]',total=80 where id='80000000-0000-4000-8000-000000000001';
  if (select draft_quantities->>'day8-test' from public.bills where id='80000000-0000-4000-8000-000000000001') <> '2' then raise exception 'FAIL open quantities not persisted'; end if;
  update public.bills set status='paid',paid_at=now(),items='[{"name":"Test Cone","price":40,"quantity":2,"costPerUnit":10}]' where id='80000000-0000-4000-8000-000000000001';
  update public.items set archived=true where item_key='day8-test';
  if (select items->0->>'name' from public.bills where id='80000000-0000-4000-8000-000000000001') <> 'Test Cone' then raise exception 'FAIL archive altered snapshot'; end if;
  insert into public.expense_names (name) values ('Milk');
  insert into public.expenses (id,shop_type,expense_date,amount,category) values ('80000000-0000-4000-8000-000000000002','snacks',current_date,35,'Milk');
  insert into public.expenses (id,shop_type,expense_date,amount,category,name) values ('80000000-0000-4000-8000-000000000003','snacks',current_date,120,'Milk','Milk delivery');
  select total_spent,usage_count into n,c from public.expense_name_suggestions() where name='Milk';
  if n is distinct from 35 or c is distinct from 1 then raise exception 'FAIL legacy expenses missing from suggestions'; end if;
  select total_spent,usage_count into n,c from public.expense_name_suggestions() where name='Milk delivery';
  if n is distinct from 120 or c is distinct from 1 then raise exception 'FAIL named expense statistics incorrect'; end if;
  update public.expenses set status='void' where id='80000000-0000-4000-8000-000000000003';
  select total_spent,usage_count into n,c from public.expense_name_suggestions() where name='Milk delivery';
  if n is distinct from 0 or c is distinct from 0 then raise exception 'FAIL void expense still included'; end if;
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}',true);
  if (select count(*) from public.items) <> 0 or (select count(*) from public.expense_name_suggestions()) <> 0 then raise exception 'FAIL another owner can read items or suggestions'; end if;
  raise exception 'ALL DAY 8 RULES PASSED';
end $test$;