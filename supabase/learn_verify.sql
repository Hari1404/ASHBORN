-- ASHBORN Learn: check that the Learn database was set up. Run in the Supabase SQL Editor AFTER timer_schema.sql and learn_schema.sql (and timer_verify.sql).
-- Expected result: 24 rows, exactly as the "expect" column says.
select 'learn_tables_exist' as check_name, (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('learn_gates', 'learn_item_state', 'learn_region_state'))::text as result, '3' as expect
union all
select 'learn_row_level_security_on', (select count(*) from pg_tables where schemaname = 'public' and tablename in ('learn_gates', 'learn_item_state', 'learn_region_state') and rowsecurity)::text, '3'
union all
select 'thirty_six_gates', (select count(*) from public.learn_gates)::text, '36'
union all
select 'one_region_for_each_gate', (select count(distinct region_key) from public.learn_gates)::text, '36'
union all
select 'gate_python_d_is_pyg_4', (select gate_tag from public.learn_gates where region_key = 'python/D'), 'PYG-4'
union all
select 'learn_functions_exist', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('learn_state', 'learn_start', 'learn_done', 'learn_undo_done', 'learn_gate_pass', 'learn_gate_set_aside', 'learn_gate_resume', 'learn_relabel', 'learn_time_use', 'learn_undo_start'))::text, '10'
union all
select 'learn_helpers_exist', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('learn_local_day', 'learn_state_json', 'learn_check_label', 'learn_region_state_guard'))::text, '4'
union all
select 'no_function_undoes_a_gate_pass', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname ~ '^learn_(gate_)?(unpass|undo_pass|undo_gate|reset)')::text, '0'
union all
select 'gate_pass_is_guarded_by_a_trigger', (select count(*) from pg_trigger where tgrelid = 'public.learn_region_state'::regclass and tgname = 'learn_region_state_guard' and not tgisinternal)::text, '1'
union all
select 'anonymous_cannot_start_learn', has_function_privilege('anon', 'public.learn_start(text, text, text)', 'execute')::text, 'false'
union all
select 'signed_in_can_start_learn', has_function_privilege('authenticated', 'public.learn_start(text, text, text)', 'execute')::text, 'true'
union all
select 'anonymous_cannot_read_learn_state', has_function_privilege('anon', 'public.learn_state()', 'execute')::text, 'false'
union all
select 'signed_in_can_read_learn_state', has_function_privilege('authenticated', 'public.learn_state()', 'execute')::text, 'true'
union all
select 'anonymous_cannot_pass_gate', has_function_privilege('anon', 'public.learn_gate_pass(text, text)', 'execute')::text, 'false'
union all
select 'signed_in_can_pass_gate', has_function_privilege('authenticated', 'public.learn_gate_pass(text, text)', 'execute')::text, 'true'
union all
select 'anonymous_cannot_relabel', has_function_privilege('anon', 'public.learn_relabel(uuid, text, text, text, boolean)', 'execute')::text, 'false'
union all
select 'signed_in_can_relabel', has_function_privilege('authenticated', 'public.learn_relabel(uuid, text, text, text, boolean)', 'execute')::text, 'true'
union all
select 'signed_in_can_read_time_use', has_function_privilege('authenticated', 'public.learn_time_use()', 'execute')::text, 'true'
union all
select 'signed_in_cannot_call_the_label_check', has_function_privilege('authenticated', 'public.learn_check_label(uuid, text, text)', 'execute')::text, 'false'
union all
select 'nobody_writes_learn_tables_directly', (has_table_privilege('authenticated', 'public.learn_item_state', 'insert') or has_table_privilege('authenticated', 'public.learn_region_state', 'update') or has_table_privilege('authenticated', 'public.learn_gates', 'insert'))::text, 'false'
union all
select 'signed_in_reads_own_rows', (has_table_privilege('authenticated', 'public.learn_item_state', 'select') and has_table_privilege('authenticated', 'public.learn_region_state', 'select'))::text, 'true'
union all
select 'learn_state_answers_an_object', jsonb_typeof(public.learn_state()), 'object'
union all
select 'learn_state_has_three_keys', (select count(*) from jsonb_object_keys(public.learn_state()))::text, '3'
union all
select 'learn_time_use_answers_a_list', jsonb_typeof(public.learn_time_use()), 'array';
