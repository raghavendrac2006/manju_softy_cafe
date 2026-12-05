-- Day 9 demo cleanup: every check must return zero rows.
-- These two owner IDs belonged to temporary test accounts that no longer exist.
-- No row belonging to either real owner is included in these checks.
WITH test_owners(user_id) AS (
  VALUES
    ('7cf0c316-7e73-4686-a3ec-a6be23bbae72'::uuid),
    ('d3dbfc5f-ea61-4549-836f-8189bea350f6'::uuid),
    ('980a1bec-8b77-4728-a02a-05e6440cfb86'::uuid)
)
SELECT 'temporary test owners' AS check_name, count(*) AS unexpected_rows
FROM auth.users u JOIN test_owners t ON t.user_id = u.id
UNION ALL
SELECT 'active temporary test bills', count(*)
FROM public.bills b JOIN test_owners t ON t.user_id = b.user_id
WHERE b.status <> 'cancelled'
UNION ALL
SELECT 'temporary test items', count(*)
FROM public.items i JOIN test_owners t ON t.user_id = i.user_id
UNION ALL
SELECT 'active temporary test expenses', count(*)
FROM public.expenses e JOIN test_owners t ON t.user_id = e.user_id
WHERE e.status <> 'void'
UNION ALL
SELECT 'active temporary test shops', count(*)
FROM public.shops s JOIN test_owners t ON t.user_id = s.user_id;
