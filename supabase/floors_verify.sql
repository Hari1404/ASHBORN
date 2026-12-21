-- ASHBORN Floors database (Packet 13B): check that floors_schema.sql was run. Run in the Supabase SQL Editor AFTER floors_schema.sql.
-- Expected result: 24 rows. In every row the "result" column must equal the "expect" column.
-- It reads only the structure of the database and the seed of the seven floors: it writes nothing and needs no sign-in.
select 'tables_exist' as check_name, (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('floor_settings', 'floor_state', 'floor_attempts', 'day_results', 'floor_events'))::text as result, '5' as expect
union all
select 'row_level_security_on', (select count(*) from pg_tables where schemaname = 'public' and tablename in ('floor_settings', 'floor_state', 'floor_attempts', 'day_results', 'floor_events') and rowsecurity)::text, '5'
union all
select 'select_own_policies', (select count(*) from pg_policies where schemaname = 'public' and tablename in ('floor_settings', 'floor_state', 'floor_attempts', 'day_results', 'floor_events') and cmd = 'SELECT')::text, '5'
union all
select 'no_write_policies', (select count(*) from pg_policies where schemaname = 'public' and tablename in ('floor_settings', 'floor_state', 'floor_attempts', 'day_results', 'floor_events') and cmd <> 'SELECT')::text, '0'
union all
select 'anonymous_can_read_a_table', (select count(*) from unnest(array['floor_settings', 'floor_state', 'floor_attempts', 'day_results', 'floor_events']) as t where has_table_privilege('anon', 'public.' || t, 'select'))::text, '0'
union all
select 'signed_in_can_read_the_tables', (select count(*) from unnest(array['floor_settings', 'floor_state', 'floor_attempts', 'day_results', 'floor_events']) as t where has_table_privilege('authenticated', 'public.' || t, 'select'))::text, '5'
union all
select 'signed_in_can_write_a_table', (select count(*) from unnest(array['floor_settings', 'floor_state', 'floor_attempts', 'day_results', 'floor_events']) as t cross join unnest(array['insert', 'update', 'delete', 'truncate']) as p where has_table_privilege('authenticated', 'public.' || t, p))::text, '0'
union all
select 'functions_exist', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('floors_default_settings', 'floors_load', 'floors_start', 'floors_set_setting', 'floors_set_good_from', 'floors_apply'))::text, '6'
union all
select 'one_apply_function', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'floors_apply')::text, '1'
union all
select 'anonymous_can_call_a_function', (select count(*) from unnest(array['public.floors_default_settings()', 'public.floors_load()', 'public.floors_start(date)', 'public.floors_set_setting(integer, integer, integer, integer)', 'public.floors_set_good_from(integer, integer)', 'public.floors_apply(integer, jsonb)']) as f where has_function_privilege('anon', f, 'execute'))::text, '0'
union all
select 'signed_in_can_call_the_functions', (select count(*) from unnest(array['public.floors_default_settings()', 'public.floors_load()', 'public.floors_start(date)', 'public.floors_set_setting(integer, integer, integer, integer)', 'public.floors_set_good_from(integer, integer)', 'public.floors_apply(integer, jsonb)']) as f where has_function_privilege('authenticated', f, 'execute'))::text, '6'
union all
select 'the_four_writers_are_security_definer', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('floors_start', 'floors_set_setting', 'floors_set_good_from', 'floors_apply') and p.prosecdef)::text, '4'
union all
select 'the_two_readers_are_not', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('floors_default_settings', 'floors_load') and p.prosecdef)::text, '0'
union all
select 'status_names_checked', (select count(*) from pg_constraint where conrelid = 'public.day_results'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%hit%skip%miss%not_judged%')::text, '1'
union all
select 'event_names_checked', (select count(*) from pg_constraint where conrelid = 'public.floor_events'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%floor_cleared%attempt_reset%skip_used%day_corrected%')::text, '1'
union all
select 'event_never_twice_index', (select count(*) from pg_indexes where schemaname = 'public' and indexname = 'floor_events_once_idx')::text, '1'
union all
select 'seed_seven_floors', (select count(*) from public.floors_default_settings())::text, '7'
union all
select 'seed_targets_in_minutes', (select string_agg(target::text, '|' order by floor) from public.floors_default_settings()), '60|90|120|180|240|270|300'
union all
select 'seed_days_and_skips', (select string_agg(days::text || '/' || skips::text, '|' order by floor) from public.floors_default_settings()), '14/1|21/1|28/2|35/2|42/3|49/3|56/3'
union all
select 'seed_names', (select string_agg(name, '|' order by floor) from public.floors_default_settings()), 'First step|Finding rhythm|Building heat|In the zone|Locked in|Near the top|The summit'
union all
select 'seed_colours_and_glyphs', (select string_agg(colour || glyph, '|' order by floor) from public.floors_default_settings()), '#989898.|#ae9a8d~|#c97152*|#f0772do|#f9a129#|#f2cd6f8|#fdf6d8M'
union all
select 'load_without_sign_in', public.floors_load() ->> 'started', 'false'
union all
select 'good_from_column_exists', (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'floor_settings' and column_name = 'good_from' and is_nullable = 'YES')::text, '1'
union all
select 'good_from_is_checked', (select count(*) from pg_constraint where conrelid = 'public.floor_settings'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%good_from%1%1440%')::text, '1';