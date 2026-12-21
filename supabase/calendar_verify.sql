-- ASHBORN Calendar: check that the database was set up. Run in the Supabase SQL Editor AFTER calendar.sql.
-- Expected result: 7 rows, exactly as the "expect" column says. It holds only counts and settings of the function, never your data.
select 'function_exists' as check_name, (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'calendar_range')::text as result, '1' as expect
union all
select 'anonymous_cannot_call', has_function_privilege('anon', 'public.calendar_range(date, date)', 'execute')::text, 'false'
union all
select 'signed_in_can_call', has_function_privilege('authenticated', 'public.calendar_range(date, date)', 'execute')::text, 'true'
union all
select 'is_security_definer', (select p.prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'calendar_range')::text, 'true'
union all
select 'only_reads_never_writes', (select p.provolatile::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'calendar_range'), 's'
union all
select 'search_path_is_empty', (select 'search_path=""' = any(coalesce(p.proconfig, array[]::text[])) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'calendar_range')::text, 'true'
union all
select 'only_one_calendar_range', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'calendar_range' and pg_get_function_identity_arguments(p.oid) = 'p_from date, p_to date')::text, '1';
