create index expenses_owner_name on public.expenses (user_id, name);
create function public.expense_name_suggestions() returns table(name text,last_amount numeric,category text,usage_count bigint,total_spent numeric) language sql stable security invoker set search_path = public as $$
 with entries as (
 select coalesce(nullif(e.name,''),e.category) as label,e.amount,e.category,e.created_at,e.id from public.expenses e where e.user_id=auth.uid() and e.status='active'
 )
 select n.name,coalesce(last.amount,0),coalesce(last.category,n.category),coalesce(totals.count,0),coalesce(totals.amount,0)
 from public.expense_names n
 left join lateral (select e.amount,e.category from entries e where lower(e.label)=lower(n.name) order by e.created_at desc,e.id desc limit 1) last on true
 left join lateral (select count(*) as count,sum(e.amount) as amount from entries e where lower(e.label)=lower(n.name)) totals on true
 where n.user_id=auth.uid();
$$;
revoke all on function public.expense_name_suggestions() from public,anon;
grant execute on function public.expense_name_suggestions() to authenticated;