-- ASHBORN The Oath: check that the database was set up. Run in the Supabase SQL Editor AFTER oath_schema.sql AND the private messages seed file.
-- Expected result: 31 rows, exactly as the "expect" column says. This file holds only counts, never message text.
select 'tables_exist' as check_name, (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('oath_runs', 'oath_days', 'oath_settings', 'oath_messages', 'oath_shown'))::text as result, '5' as expect
union all
select 'row_level_security_on', (select count(*) from pg_tables where schemaname = 'public' and tablename in ('oath_runs', 'oath_days', 'oath_settings', 'oath_messages', 'oath_shown') and rowsecurity)::text, '5'
union all
select 'functions_exist', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('oath_best_seconds', 'oath_run_json', 'oath_state', 'oath_take', 'oath_break', 'oath_set_trigger', 'oath_outside', 'oath_day_set', 'oath_pick_message', 'oath_settings_json', 'oath_set_settings', 'oath_reset_settings'))::text, '12'
union all
select 'anonymous_cannot_take', has_function_privilege('anon', 'public.oath_take(text)', 'execute')::text, 'false'
union all
select 'signed_in_can_take', has_function_privilege('authenticated', 'public.oath_take(text)', 'execute')::text, 'true'
union all
select 'anonymous_cannot_pick_message', has_function_privilege('anon', 'public.oath_pick_message(text)', 'execute')::text, 'false'
union all
select 'signed_in_can_pick_message', has_function_privilege('authenticated', 'public.oath_pick_message(text)', 'execute')::text, 'true'
union all
select 'helpers_not_callable_by_app', (has_function_privilege('authenticated', 'public.oath_best_seconds(uuid)', 'execute') or has_function_privilege('authenticated', 'public.oath_run_json(public.oath_runs)', 'execute'))::text, 'false'
union all
select 'app_cannot_read_messages', (has_table_privilege('authenticated', 'public.oath_messages', 'select') or has_table_privilege('anon', 'public.oath_messages', 'select'))::text, 'false'
union all
select 'app_cannot_read_shown', (has_table_privilege('authenticated', 'public.oath_shown', 'select') or has_table_privilege('anon', 'public.oath_shown', 'select'))::text, 'false'
union all
select 'app_can_read_own_runs', has_table_privilege('authenticated', 'public.oath_runs', 'select')::text, 'true'
union all
select 'app_cannot_write_runs', (has_table_privilege('authenticated', 'public.oath_runs', 'insert') or has_table_privilege('authenticated', 'public.oath_runs', 'update') or has_table_privilege('authenticated', 'public.oath_runs', 'delete'))::text, 'false'
union all
select 'anonymous_cannot_read_runs', has_table_privilege('anon', 'public.oath_runs', 'select')::text, 'false'
union all
select 'one_open_run_per_person', (select count(*) from pg_indexes where schemaname = 'public' and tablename = 'oath_runs' and indexname = 'oath_runs_one_open_idx')::text, '1'
union all
select 'anonymous_cannot_set_the_day', has_function_privilege('anon', 'public.oath_day_set(text, integer, integer, integer, boolean)', 'execute')::text, 'false'
union all
select 'signed_in_can_set_the_day', has_function_privilege('authenticated', 'public.oath_day_set(text, integer, integer, integer, boolean)', 'execute')::text, 'true'
union all
select 'one_day_set_function_only', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'oath_day_set')::text, '1'
union all
select 'bathed_column_ok', (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'oath_days' and column_name = 'bathed' and data_type = 'boolean' and is_nullable = 'NO' and column_default = 'false')::text, '1'
union all
select 'anonymous_cannot_set_settings', has_function_privilege('anon', 'public.oath_set_settings(integer, integer, integer, integer, integer, integer, integer)', 'execute')::text, 'false'
union all
select 'signed_in_can_set_settings', has_function_privilege('authenticated', 'public.oath_set_settings(integer, integer, integer, integer, integer, integer, integer)', 'execute')::text, 'true'
union all
select 'anonymous_cannot_reset_settings', has_function_privilege('anon', 'public.oath_reset_settings()', 'execute')::text, 'false'
union all
select 'signed_in_can_reset_settings', has_function_privilege('authenticated', 'public.oath_reset_settings()', 'execute')::text, 'true'
union all
select 'settings_helper_not_callable_by_app', (has_function_privilege('authenticated', 'public.oath_settings_json(uuid)', 'execute') or has_function_privilege('anon', 'public.oath_settings_json(uuid)', 'execute'))::text, 'false'
union all
select 'app_can_read_own_settings', has_table_privilege('authenticated', 'public.oath_settings', 'select')::text, 'true'
union all
select 'app_cannot_write_settings', (has_table_privilege('authenticated', 'public.oath_settings', 'insert') or has_table_privilege('authenticated', 'public.oath_settings', 'update') or has_table_privilege('authenticated', 'public.oath_settings', 'delete'))::text, 'false'
union all
select 'anonymous_cannot_read_settings', has_table_privilege('anon', 'public.oath_settings', 'select')::text, 'false'
union all
select 'settings_four_checks', (select count(*) from pg_constraint where conrelid = 'public.oath_settings'::regclass and contype = 'c')::text, '4'
union all
select 'messages_loaded', (select count(*) from public.oath_messages)::text, '180'
union all
select 'messages_per_step_first_second_aggressive_restart', (select count(*) filter (where step = 'first') || '/' || count(*) filter (where step = 'second') || '/' || count(*) filter (where step = 'aggressive') || '/' || count(*) filter (where step = 'restart') from public.oath_messages), '110/20/30/20'
union all
select 'messages_with_a_time_band', (select count(*) from public.oath_messages where min_seconds is not null)::text, '20'
union all
select 'messages_with_time_slot_and_best_slot', (select count(*) filter (where needs_time) || '/' || count(*) filter (where needs_best) from public.oath_messages), '15/3';
