-- ASHBORN: check that timer_switch_and_undo.sql (Packets C1c and C2) was run. Run in the Supabase SQL Editor AFTER that file.
-- Expected result: 14 rows, and in every row the result must be the same as the expect column.
select 'sides_column_in_running_and_saved' as check_name, (select count(*) from information_schema.columns where table_schema = 'public' and table_name in ('timer_running', 'timer_sessions') and column_name = 'sides')::text as result, '2' as expect
union all
select 'switch_function_exists', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'timer_switch_side')::text, '1'
union all
select 'undo_start_function_exists', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'learn_undo_start')::text, '1'
union all
select 'only_one_timer_end', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'timer_end')::text, '1'
union all
select 'running_row_carries_sides', (position('''sides''' in pg_get_functiondef('public.timer_row_json(public.timer_running)'::regprocedure)) > 0)::text, 'true'
union all
select 'timer_end_saves_sides', (position('sides' in pg_get_functiondef('public.timer_end(boolean)'::regprocedure)) > 0)::text, 'true'
union all
select 'time_use_splits_by_source', (position('sides' in pg_get_functiondef('public.learn_time_use()'::regprocedure)) > 0)::text, 'true'
union all
select 'relabel_clears_the_log_on_a_new_source', (position('sides' in pg_get_functiondef('public.learn_relabel(uuid, text, text, text, boolean)'::regprocedure)) > 0)::text, 'true'
union all
select 'anonymous_cannot_switch', has_function_privilege('anon', 'public.timer_switch_side(text)', 'execute')::text, 'false'
union all
select 'signed_in_can_switch', has_function_privilege('authenticated', 'public.timer_switch_side(text)', 'execute')::text, 'true'
union all
select 'anonymous_cannot_undo_start', has_function_privilege('anon', 'public.learn_undo_start(text)', 'execute')::text, 'false'
union all
select 'signed_in_can_undo_start', has_function_privilege('authenticated', 'public.learn_undo_start(text)', 'execute')::text, 'true'
union all
select 'sides_must_be_a_list_in_running', (select count(*) from pg_constraint where conrelid = 'public.timer_running'::regclass and conname = 'timer_running_sides_is_list')::text, '1'
union all
select 'sides_must_be_a_list_in_saved', (select count(*) from pg_constraint where conrelid = 'public.timer_sessions'::regclass and conname = 'timer_sessions_sides_is_list')::text, '1';
