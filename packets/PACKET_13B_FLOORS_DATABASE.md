# PACKET 13B: FLOORS IN THE DATABASE (the tables and functions that keep the floors, run by hand in Supabase)

Paste this one line into the agent: Execute packets/PACKET_13B_FLOORS_DATABASE.md exactly as written. Do not decide anything.

Kind: build and SQL. Written by the planner on 2026-12-11, after the owner's "ok" to P5 (the targets are minutes: 60 / 90 / 120 / 180 / 240 / 270 / 300). Part 1 is done by the agent (three new files, four edited documents, a commit). Part 2 is done BY THE OWNER BY HAND in the Supabase dashboard.

Step 0 and DONE-CHECK 3 were changed on 2026-12-11 (after the first run stopped at Step 0 on master, with 63 untracked files and folders in the project) to allow untracked files. Nothing else in this packet changed.

Already tried by the planner on a clone of learn-12B2 at ab7ce09: `node scripts/check-tags.mjs` printed `TAGS OK: 97 tags, 211 places` and `CONNECTIONS OK: 103 connections, 1002 anchors, 464 classes, 139 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed 92 files and 3914 tests passed (before this packet: 91 files and 3898 tests); `npm run build` passed.

## GOAL
Give Floors its database: five tables, five functions and a file that checks them. The rules of Floors stay in the app (src/lib/floorsRules.ts). The database keeps what the rules produce. Nothing in the app changes: no screen and no call from the app.

## RULES FOR THE AGENT (read first)
- Create ONLY the three files below and edit ONLY the four documents below. Make no other file (no helper scripts, no notes).
- Do not run any SQL. Do not touch .env. Decide nothing. Copy the files exactly: do not rewrite, improve or rename anything, and do not "fix" a number.
- A FIND text must be found EXACTLY once. If it is not, or a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `learn-12B2`; the newest commit is `ab7ce09` (Packet 13C0); and EVERY line of `git status --short` starts with `??` (an untracked file or folder: these are allowed, in any number, because Step 4 stages by name and never takes them). A line that starts with anything else (a space, `M`, `A`, `D`, `R`, `U`) is a changed file: STOP and report the raw output. Any other branch or commit: STOP and report the raw output.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (Reason: `npm test` also runs test files found in untracked folders, which would change the counts of Step 4.) If it prints anything: STOP and report the raw output.

## STEP 1: Create the three files
Write each file with EXACTLY the content between its BEGIN FILE and END FILE lines (those two lines are not part of the file).

### FILE: supabase/floors_schema.sql
BEGIN FILE
-- ASHBORN Floors database (Packet 13B). Run ONCE in the Supabase SQL Editor (safe to run again).
-- It needs nothing from the timer files. Floors reads the day number of a day through timer_day_score (supabase/day_score.sql) in the app (Packet 13C), never in here.
-- The RULES of Floors (what a hit, a skip and a miss are, the catch-up close, SKIP TODAY, Move Up) are NOT in this file. They are in src/lib/floorsRules.ts: one copy only
-- (DECISIONS_FLOORS.md, CONNECTIONS.md C103). This file stores what the rules produce, and it guards the writing.
--
-- Who writes: only floors_start, floors_set_setting and floors_apply (all three security definer). Nobody writes a table directly.
-- A closed day is written once and no function here changes or deletes it (F10). A setting change never touches an attempt that has started (F9).
-- Every change of the state goes through floors_apply in ONE transaction and is refused as STALE when the state moved on since the app read it
-- (two devices, a retry, a second press of Move Up). The app then reads the state again and works it out again.
--
-- Names in the answers: the column "day" of day_results and floor_events is the key "date" in the answers of floors_load, because the rules call it date.
-- Numbers that are PLACEHOLDERS (cheap to change; they only guard the writing, the rules do not read them):
--   1 to 1440 = a target in minutes (a day has 1440 minutes)
--   1 to 365  = the days of a window; skips are 0 up to (days - 1)
--   40        = the longest name of a floor
-- The seed of the seven floors (floors_default_settings) is from DECISIONS_FLOORS.md section 2 and P5 (answered ok on 2026-12-11): the targets are MINUTES.

-- 1. The settings of the floors of one person (one row per floor). Name, colour and glyph are for the screens; target, days and skips are what an attempt copies when it starts.
create table if not exists public.floor_settings (
  user_id uuid not null references auth.users (id) on delete cascade,
  floor integer not null check (floor >= 1),
  name text not null check (char_length(name) between 1 and 40),
  target integer not null check (target between 1 and 1440),
  days integer not null check (days between 1 and 365),
  skips integer not null check (skips >= 0),
  colour text not null check (colour ~ '^#[0-9a-f]{6}$'),
  glyph text not null check (char_length(glyph) = 1),
  updated_at timestamptz not null default now(),
  primary key (user_id, floor),
  check (skips < days)
);

-- 2. The small state row of one person: where Floors stands. "version" goes up by one with every change; it is what makes a stale change refused.
create table if not exists public.floor_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  version integer not null default 1 check (version >= 1),
  last_closed date not null,
  pending_skip date,
  ready boolean not null default false,
  summit boolean not null default false,
  moved_up_on date,
  updated_at timestamptz not null default now(),
  check (not (ready and summit)),
  check (pending_skip is null or pending_skip = last_closed + 1),
  check (moved_up_on is null or moved_up_on <= last_closed + 1)
);

-- 3. Every attempt (the last one is the current one). target, days and skips are copied from the settings when the attempt starts (F9) and never change.
create table if not exists public.floor_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  id integer not null check (id >= 1),
  floor integer not null check (floor >= 1),
  started_on date not null,
  target integer not null check (target between 1 and 1440),
  days integer not null check (days between 1 and 365),
  skips integer not null check (skips >= 0),
  done integer not null default 0 check (done >= 0),
  skips_used integer not null default 0 check (skips_used >= 0),
  ended_on date,
  end_reason text check (end_reason in ('miss', 'cleared')),
  primary key (user_id, id),
  check (done <= days),
  check (skips_used <= skips and skips_used <= done),
  check ((ended_on is null) = (end_reason is null)),
  check (ended_on is null or ended_on >= started_on)
);

-- 4. One row per closed day, written once (F10). The status is judged by the rules and stored as it was.
create table if not exists public.day_results (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  score numeric(9, 3) not null check (score >= 0),
  sessions integer not null check (sessions >= 0),
  formula_version integer not null check (formula_version >= 1),
  status text not null check (status in ('hit', 'skip', 'miss', 'not_judged')),
  floor integer not null check (floor >= 1),
  attempt_id integer not null,
  closed_at timestamptz not null default now(),
  primary key (user_id, day),
  foreign key (user_id, attempt_id) references public.floor_attempts (user_id, id)
);

-- 5. The events (F12), in the order they happened (seq). The same event is never stored twice, except a correction (day_corrected, used by a later packet).
create table if not exists public.floor_events (
  user_id uuid not null references auth.users (id) on delete cascade,
  seq integer not null check (seq >= 1),
  type text not null check (type in ('floor_cleared', 'attempt_reset', 'skip_used', 'day_corrected')),
  day date not null,
  floor integer not null check (floor >= 1),
  attempt_id integer not null,
  data jsonb check (data is null or jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  primary key (user_id, seq),
  foreign key (user_id, attempt_id) references public.floor_attempts (user_id, id)
);
create unique index if not exists floor_events_once_idx on public.floor_events (user_id, type, day, attempt_id) where type <> 'day_corrected';

-- 6. Row level security: a person reads only their own rows and writes nothing directly.
alter table public.floor_settings enable row level security;
alter table public.floor_state enable row level security;
alter table public.floor_attempts enable row level security;
alter table public.day_results enable row level security;
alter table public.floor_events enable row level security;

drop policy if exists floor_settings_select_own on public.floor_settings;
create policy floor_settings_select_own on public.floor_settings
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists floor_state_select_own on public.floor_state;
create policy floor_state_select_own on public.floor_state
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists floor_attempts_select_own on public.floor_attempts;
create policy floor_attempts_select_own on public.floor_attempts
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists day_results_select_own on public.day_results;
create policy day_results_select_own on public.day_results
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists floor_events_select_own on public.floor_events;
create policy floor_events_select_own on public.floor_events
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.floor_settings from public, anon, authenticated;
revoke all on public.floor_state from public, anon, authenticated;
revoke all on public.floor_attempts from public, anon, authenticated;
revoke all on public.day_results from public, anon, authenticated;
revoke all on public.floor_events from public, anon, authenticated;
grant select on public.floor_settings to authenticated;
grant select on public.floor_state to authenticated;
grant select on public.floor_attempts to authenticated;
grant select on public.day_results to authenticated;
grant select on public.floor_events to authenticated;

-- 7. floors_default_settings(): the seed of the seven floors (DECISIONS_FLOORS.md section 2, targets in minutes since P5). Pure: no table is read.
create or replace function public.floors_default_settings()
returns table (floor integer, name text, target integer, days integer, skips integer, colour text, glyph text)
language sql
immutable
set search_path = ''
as $$
  select * from (values
    (1, 'First step', 60, 14, 1, '#989898', '.'),
    (2, 'Finding rhythm', 90, 21, 1, '#ae9a8d', '~'),
    (3, 'Building heat', 120, 28, 2, '#c97152', '*'),
    (4, 'In the zone', 180, 35, 2, '#f0772d', 'o'),
    (5, 'Locked in', 240, 42, 3, '#f9a129', '#'),
    (6, 'Near the top', 270, 49, 3, '#f2cd6f', '8'),
    (7, 'The summit', 300, 56, 3, '#fdf6d8', 'M')
  ) as v (floor, name, target, days, skips, colour, glyph)
$$;

-- 8. floors_load(): the whole state of the signed-in person, as one answer. Read-only. {"started": false} when Floors was never started (or nobody is signed in).
--    Answer keys: started, version, last_closed, pending_skip, ready, summit, moved_up_on, settings, attempts, results, events.
--    A setting has: floor, name, target, days, skips, colour, glyph. An attempt has: id, floor, started_on, target, days, skips, done, skips_used, ended_on, end_reason.
--    A result has: date, score, sessions, formula_version, status, floor, attempt_id. An event has: type, date, floor, attempt_id, data.
create or replace function public.floors_load()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case when st.user_id is null then jsonb_build_object('started', false)
  else jsonb_build_object(
    'started', true,
    'version', st.version,
    'last_closed', st.last_closed,
    'pending_skip', st.pending_skip,
    'ready', st.ready,
    'summit', st.summit,
    'moved_up_on', st.moved_up_on,
    'settings', (select coalesce(jsonb_agg(jsonb_build_object('floor', f.floor, 'name', f.name, 'target', f.target, 'days', f.days, 'skips', f.skips, 'colour', f.colour, 'glyph', f.glyph) order by f.floor), '[]'::jsonb)
                 from public.floor_settings f where f.user_id = st.user_id),
    'attempts', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'floor', a.floor, 'started_on', a.started_on, 'target', a.target, 'days', a.days, 'skips', a.skips, 'done', a.done, 'skips_used', a.skips_used, 'ended_on', a.ended_on, 'end_reason', a.end_reason) order by a.id), '[]'::jsonb)
                 from public.floor_attempts a where a.user_id = st.user_id),
    'results', (select coalesce(jsonb_agg(jsonb_build_object('date', r.day, 'score', r.score, 'sessions', r.sessions, 'formula_version', r.formula_version, 'status', r.status, 'floor', r.floor, 'attempt_id', r.attempt_id) order by r.day), '[]'::jsonb)
                 from public.day_results r where r.user_id = st.user_id),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('type', e.type, 'date', e.day, 'floor', e.floor, 'attempt_id', e.attempt_id, 'data', e.data) order by e.seq), '[]'::jsonb)
                 from public.floor_events e where e.user_id = st.user_id)
  ) end
  from (select (select auth.uid()) as uid) me
  left join public.floor_state st on st.user_id = me.uid
$$;

-- 9. floors_start(first_day): starts Floors for the signed-in person (P4: floor 1, day 1 on the day it goes live; days before are not judged).
--    Writes the seven settings, the state (nothing closed yet: last_closed is the day before first_day) and attempt 1 on floor 1.
--    Safe to call again, and from two devices at once: when Floors is already started nothing is written and the state is returned.
--    first_day is today in the person's time zone, so it can only be the day before, the same day or the day after the UTC day (BAD_DAY otherwise).
create or replace function public.floors_start(p_first_day date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  utc_today date := (now() at time zone 'utc')::date;
  made uuid;
begin
  if uid is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_first_day is null or p_first_day < utc_today - 1 or p_first_day > utc_today + 1 then
    raise exception 'BAD_DAY';
  end if;
  insert into public.floor_state (user_id, last_closed)
  values (uid, p_first_day - 1)
  on conflict (user_id) do nothing
  returning user_id into made;
  if made is not null then
    insert into public.floor_settings (user_id, floor, name, target, days, skips, colour, glyph)
    select uid, d.floor, d.name, d.target, d.days, d.skips, d.colour, d.glyph from public.floors_default_settings() as d;
    insert into public.floor_attempts (user_id, id, floor, started_on, target, days, skips)
    select uid, 1, d.floor, p_first_day, d.target, d.days, d.skips from public.floors_default_settings() as d where d.floor = 1;
  end if;
  return public.floors_load();
end
$$;

-- 10. floors_set_setting(floor, target, days, skips): changes the three numbers of one floor. It applies from the NEXT attempt: no attempt is touched (F9).
--     It raises the version, so a change that was worked out from the old settings is refused as STALE.
--     Errors: NOT_SIGNED_IN, BAD_SETTING (a number outside the placeholders above), NOT_STARTED, BAD_FLOOR.
create or replace function public.floors_set_setting(p_floor integer, p_target integer, p_days integer, p_skips integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v integer;
begin
  if uid is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_floor is null or p_target is null or p_days is null or p_skips is null
     or p_target not between 1 and 1440 or p_days not between 1 and 365 or p_skips < 0 or p_skips >= p_days then
    raise exception 'BAD_SETTING';
  end if;
  perform 1 from public.floor_state where user_id = uid for update;
  if not found then
    raise exception 'NOT_STARTED';
  end if;
  update public.floor_settings
  set target = p_target, days = p_days, skips = p_skips, updated_at = now()
  where user_id = uid and floor = p_floor;
  if not found then
    raise exception 'BAD_FLOOR';
  end if;
  update public.floor_state set version = version + 1, updated_at = now() where user_id = uid returning version into v;
  return jsonb_build_object('ok', true, 'version', v);
end
$$;

-- 11. floors_apply(expected_version, change): the ONE writer of the state. The app works the change out with the rules (floorsRules.ts) and sends it here.
--     change = { "attempts": [...], "results": [...], "events": [...], "state": { last_closed, pending_skip, ready, summit, moved_up_on } } (state is required, the lists are optional).
--     Everything is written in ONE transaction, or nothing is.
--     - Refused as STALE ({"ok": false, "reason": "STALE", "version": the current one}) when the version is not the expected one. Nothing is written.
--     - results: new closed days only. The first is the day after last_closed, each next is the day after the one before, none is later than the UTC day. A closed day is never changed or deleted.
--     - attempts: an attempt that is new must be the next id. An attempt that exists may change only done, skips_used, ended_on and end_reason, only while it is not ended, and never backwards.
--     - events: appended in the order given. state: last_closed must be the last closed day; moved_up_on never goes back.
--     Errors: NOT_SIGNED_IN, NOT_STARTED, and BAD_CHANGE (with the reason in the text) for anything else the database refuses.
--     Answer: { "ok": true, "version": the new one, "closed": how many days were written }.
create or replace function public.floors_apply(p_expected_version integer, p_change jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  utc_today date := (now() at time zone 'utc')::date;
  st public.floor_state;
  cur public.floor_attempts;
  x jsonb;
  s jsonb;
  max_id integer;
  prev date;
  next_seq integer;
  attempt_floor integer;
  new_version integer;
  closed integer := 0;
begin
  if uid is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_expected_version is null or p_change is null or jsonb_typeof(p_change) is distinct from 'object'
     or jsonb_typeof(p_change -> 'state') is distinct from 'object' then
    raise exception 'BAD_CHANGE: a version and a change with a state are needed';
  end if;
  select * into st from public.floor_state where user_id = uid for update;
  if not found then
    raise exception 'NOT_STARTED';
  end if;
  if st.version <> p_expected_version then
    return jsonb_build_object('ok', false, 'reason', 'STALE', 'version', st.version);
  end if;
  begin
    -- 1. attempts first: the results and the events point to them
    select coalesce(max(id), 0) into max_id from public.floor_attempts where user_id = uid;
    for x in
      select e.value from jsonb_array_elements(coalesce(p_change -> 'attempts', '[]'::jsonb)) as e order by (e.value ->> 'id')::integer
    loop
      select * into cur from public.floor_attempts where user_id = uid and id = (x ->> 'id')::integer;
      if found then
        if cur.ended_on is not null then
          raise exception 'BAD_CHANGE: attempt % is ended', cur.id;
        end if;
        if cur.floor is distinct from (x ->> 'floor')::integer or cur.started_on is distinct from (x ->> 'started_on')::date
           or cur.target is distinct from (x ->> 'target')::integer or cur.days is distinct from (x ->> 'days')::integer
           or cur.skips is distinct from (x ->> 'skips')::integer then
          raise exception 'BAD_CHANGE: attempt % changed what it started with', cur.id;
        end if;
        if (x ->> 'done')::integer < cur.done or (x ->> 'skips_used')::integer < cur.skips_used then
          raise exception 'BAD_CHANGE: attempt % went backwards', cur.id;
        end if;
        update public.floor_attempts
        set done = (x ->> 'done')::integer, skips_used = (x ->> 'skips_used')::integer,
            ended_on = (x ->> 'ended_on')::date, end_reason = x ->> 'end_reason'
        where user_id = uid and id = cur.id;
      else
        if (x ->> 'id')::integer is distinct from max_id + 1 then
          raise exception 'BAD_CHANGE: attempt % is not the next one', x ->> 'id';
        end if;
        insert into public.floor_attempts (user_id, id, floor, started_on, target, days, skips, done, skips_used, ended_on, end_reason)
        values (uid, (x ->> 'id')::integer, (x ->> 'floor')::integer, (x ->> 'started_on')::date, (x ->> 'target')::integer,
                (x ->> 'days')::integer, (x ->> 'skips')::integer, (x ->> 'done')::integer, (x ->> 'skips_used')::integer,
                (x ->> 'ended_on')::date, x ->> 'end_reason');
        max_id := max_id + 1;
      end if;
    end loop;

    -- 2. the closed days: new days only, one after the other from the day after last_closed, never a day that is not over
    prev := st.last_closed;
    for x in
      select e.value from jsonb_array_elements(coalesce(p_change -> 'results', '[]'::jsonb)) as e order by (e.value ->> 'date')::date
    loop
      if (x ->> 'date')::date is distinct from prev + 1 then
        raise exception 'BAD_CHANGE: day % does not follow %', x ->> 'date', prev;
      end if;
      if (x ->> 'date')::date > utc_today then
        raise exception 'BAD_CHANGE: day % is not over', x ->> 'date';
      end if;
      select a.floor into attempt_floor from public.floor_attempts as a where a.user_id = uid and a.id = (x ->> 'attempt_id')::integer;
      if attempt_floor is distinct from (x ->> 'floor')::integer then
        raise exception 'BAD_CHANGE: day % names a floor that its attempt does not have', x ->> 'date';
      end if;
      insert into public.day_results (user_id, day, score, sessions, formula_version, status, floor, attempt_id)
      values (uid, (x ->> 'date')::date, (x ->> 'score')::numeric, (x ->> 'sessions')::integer, (x ->> 'formula_version')::integer,
              x ->> 'status', (x ->> 'floor')::integer, (x ->> 'attempt_id')::integer);
      prev := (x ->> 'date')::date;
      closed := closed + 1;
    end loop;

    -- 3. the events, in the order given
    select coalesce(max(seq), 0) into next_seq from public.floor_events where user_id = uid;
    for x in
      select e.value from jsonb_array_elements(coalesce(p_change -> 'events', '[]'::jsonb)) with ordinality as e (value, n) order by e.n
    loop
      if (x ->> 'date')::date > utc_today + 1 then
        raise exception 'BAD_CHANGE: event day % has not begun', x ->> 'date';
      end if;
      next_seq := next_seq + 1;
      insert into public.floor_events (user_id, seq, type, day, floor, attempt_id, data)
      values (uid, next_seq, x ->> 'type', (x ->> 'date')::date, (x ->> 'floor')::integer, (x ->> 'attempt_id')::integer,
              nullif(x -> 'data', 'null'::jsonb));
    end loop;

    -- 4. the state
    s := p_change -> 'state';
    if (s ->> 'last_closed')::date is distinct from prev then
      raise exception 'BAD_CHANGE: last_closed % is not the last closed day %', s ->> 'last_closed', prev;
    end if;
    if st.moved_up_on is not null and ((s ->> 'moved_up_on') is null or (s ->> 'moved_up_on')::date < st.moved_up_on) then
      raise exception 'BAD_CHANGE: moved_up_on went backwards';
    end if;
    update public.floor_state
    set version = version + 1,
        last_closed = (s ->> 'last_closed')::date,
        pending_skip = (s ->> 'pending_skip')::date,
        ready = (s ->> 'ready')::boolean,
        summit = (s ->> 'summit')::boolean,
        moved_up_on = (s ->> 'moved_up_on')::date,
        updated_at = now()
    where user_id = uid
    returning version into new_version;
  exception
    when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range
         or not_null_violation or check_violation or unique_violation or foreign_key_violation or invalid_parameter_value then
      raise exception 'BAD_CHANGE: %', sqlerrm;
  end;
  return jsonb_build_object('ok', true, 'version', new_version, 'closed', closed);
end
$$;

-- 12. Who may call what: signed-in people only, never the anonymous role.
revoke all on function public.floors_default_settings() from public, anon;
revoke all on function public.floors_load() from public, anon;
revoke all on function public.floors_start(date) from public, anon;
revoke all on function public.floors_set_setting(integer, integer, integer, integer) from public, anon;
revoke all on function public.floors_apply(integer, jsonb) from public, anon;
grant execute on function public.floors_default_settings() to authenticated;
grant execute on function public.floors_load() to authenticated;
grant execute on function public.floors_start(date) to authenticated;
grant execute on function public.floors_set_setting(integer, integer, integer, integer) to authenticated;
grant execute on function public.floors_apply(integer, jsonb) to authenticated;
END FILE

### FILE: supabase/floors_verify.sql
BEGIN FILE
-- ASHBORN Floors database (Packet 13B): check that floors_schema.sql was run. Run in the Supabase SQL Editor AFTER floors_schema.sql.
-- Expected result: 22 rows. In every row the "result" column must equal the "expect" column.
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
select 'functions_exist', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('floors_default_settings', 'floors_load', 'floors_start', 'floors_set_setting', 'floors_apply'))::text, '5'
union all
select 'one_apply_function', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'floors_apply')::text, '1'
union all
select 'anonymous_can_call_a_function', (select count(*) from unnest(array['public.floors_default_settings()', 'public.floors_load()', 'public.floors_start(date)', 'public.floors_set_setting(integer, integer, integer, integer)', 'public.floors_apply(integer, jsonb)']) as f where has_function_privilege('anon', f, 'execute'))::text, '0'
union all
select 'signed_in_can_call_the_functions', (select count(*) from unnest(array['public.floors_default_settings()', 'public.floors_load()', 'public.floors_start(date)', 'public.floors_set_setting(integer, integer, integer, integer)', 'public.floors_apply(integer, jsonb)']) as f where has_function_privilege('authenticated', f, 'execute'))::text, '5'
union all
select 'the_three_writers_are_security_definer', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('floors_start', 'floors_set_setting', 'floors_apply') and p.prosecdef)::text, '3'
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
select 'load_without_sign_in', public.floors_load() ->> 'started', 'false';
END FILE

### FILE: src/lib/floorsSql.test.ts
BEGIN FILE
import { describe, expect, it } from "vitest"
import schemaFile from "../../supabase/floors_schema.sql?raw"
import verifyFile from "../../supabase/floors_verify.sql?raw"
import decisionsFile from "../../DECISIONS_FLOORS.md?raw"
import rulesFile from "./floorsRules.ts?raw"

// AB:FLOORS.SQLTESTS:START

// Tests of the Floors database (Packet 13B). Run them with: npm test
// They read the TEXT of the SQL files: npm test cannot run SQL. The structure in the real database is checked by the owner with
// supabase/floors_verify.sql in the Supabase SQL Editor (CONNECTIONS.md C103).
// The names, the fields and the seed are written in the rules (floorsRules.ts, DECISIONS_FLOORS.md) and again in the database.

// The files may have Windows line endings: they are turned into plain ones first.
const plain = (text: string) => text.replace(/\r\n/g, "\n")
const sql = plain(schemaFile)
const verify = plain(verifyFile)
const rules = plain(rulesFile)
const decisions = plain(decisionsFile)

const TABLES = ["floor_settings", "floor_state", "floor_attempts", "day_results", "floor_events"]
const FUNCTIONS = [
  "floors_default_settings()",
  "floors_load()",
  "floors_start(date)",
  "floors_set_setting(integer, integer, integer, integer)",
  "floors_apply(integer, jsonb)",
]

const body = (name: string) => sql.split("create or replace function public." + name + "(")[1]!.split("$$;")[0]!
const snake = (name: string) => name.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase())
const quoted = (line: string) => [...line.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]!)
const sqlList = (names: string[]) => "(" + names.map((n) => "'" + n + "'").join(", ") + ")"
const lineOf = (start: string) => rules.split("\n").find((l) => l.trim().startsWith(start)) ?? ""
// the field names of a type of floorsRules.ts, written one per line or all on one line
const fields = (type: string) => {
  const from = rules.indexOf("export type " + type + " = {")
  const block = rules.slice(rules.indexOf("{", from) + 1, rules.indexOf("}", from))
  return [...block.matchAll(/(?:^|;|\n)\s*([a-zA-Z]+)\??:/g)].map((m) => m[1]!)
}

describe("the Floors SQL file: what it makes and who may touch it (Packet 13B)", () => {
  it("makes exactly the five tables and the five functions", () => {
    expect([...sql.matchAll(/create table if not exists public\.(\w+) \(/g)].map((m) => m[1])).toEqual(TABLES)
    expect([...sql.matchAll(/create or replace function public\.(\w+)\(/g)].map((m) => m[1])).toEqual(
      FUNCTIONS.map((f) => f.split("(")[0]),
    )
  })

  it("lets a person read only their own rows and write nothing directly", () => {
    for (const t of TABLES) {
      expect(sql).toContain("alter table public." + t + " enable row level security;")
      expect(sql).toContain("create policy " + t + "_select_own on public." + t + "\n  for select to authenticated using (user_id = (select auth.uid()));")
      expect(sql).toContain("revoke all on public." + t + " from public, anon, authenticated;")
      expect(sql).toContain("grant select on public." + t + " to authenticated;")
    }
    expect(sql.match(/^create policy /gm)).toHaveLength(TABLES.length)
    expect(sql.match(/^grant (?!select on|execute on)/gm)).toBeNull()
  })

  it("lets only signed-in people call a function, never the anonymous role", () => {
    for (const signature of FUNCTIONS) {
      expect(sql).toContain("revoke all on function public." + signature + " from public, anon;")
      expect(sql).toContain("grant execute on function public." + signature + " to authenticated;")
    }
    expect(sql).not.toMatch(/^grant .* to .*anon/m)
  })

  it("lets only the three writers pass row level security, each with an empty search path", () => {
    for (const name of ["floors_start", "floors_set_setting", "floors_apply"]) {
      expect(body(name)).toContain("security definer\nset search_path = ''")
      expect(body(name)).toContain("if uid is null then\n    raise exception 'NOT_SIGNED_IN';")
    }
    for (const name of ["floors_default_settings", "floors_load"]) {
      expect(body(name)).not.toContain("security definer")
    }
  })

  it("never changes or deletes a closed day or an event (F10)", () => {
    expect(sql).not.toMatch(/delete from|truncate|drop table|update public\.day_results|update public\.floor_events/i)
  })
})

describe("the Floors SQL file agrees with the rules (Packet 13B)", () => {
  it("allows exactly the statuses, the event types and the end reasons of the rules", () => {
    const statuses = quoted(lineOf("export type DayStatus ="))
    const events = quoted(lineOf("export type FloorEventType ="))
    const reasons = quoted(lineOf("endReason:"))
    expect([statuses.length, events.length, reasons.length]).toEqual([4, 4, 2])
    expect(sql).toContain("status in " + sqlList(statuses))
    expect(sql).toContain("type in " + sqlList(events))
    expect(sql).toContain("end_reason in " + sqlList(reasons))
  })

  it("loads every field that the rules keep, under the same name in snake_case", () => {
    const load = body("floors_load")
    const expectLoaded = (type: string, alias: string) => {
      expect(fields(type).length).toBeGreaterThan(3)
      for (const field of fields(type)) {
        const key = snake(field)
        const column = key === "date" ? "day" : key
        expect(load).toContain("'" + key + "', " + alias + "." + column)
      }
    }
    expectLoaded("FloorSetting", "f")
    expectLoaded("FloorAttempt", "a")
    expectLoaded("DayResult", "r")
    expectLoaded("FloorEvent", "e")
  })

  it("keeps every part of the state of the rules, except the snapshot used to correct a day", () => {
    expect(fields("FloorsState")).toEqual([
      "settings", "attempts", "results", "events", "lastClosed", "pendingSkip", "ready", "summit", "movedUpOn", "beforeLastClose",
    ])
    for (const field of ["lastClosed", "pendingSkip", "ready", "summit", "movedUpOn"]) {
      expect(body("floors_load")).toContain("'" + snake(field) + "', st." + snake(field))
      expect(body("floors_apply")).toContain("s ->> '" + snake(field) + "'")
    }
  })

  it("seeds the seven floors of DECISIONS_FLOORS.md section 2, with the targets in minutes (P5)", () => {
    const inDecisions = [...decisions.matchAll(/^\| ([1-7]) \| ([^|]+?) \| (\d+) \| (\d+) \| (\d+) \| (#[0-9a-f]{6}) \| (\S) \|$/gm)]
    const inSql = [...sql.matchAll(/\((\d), '([^']+)', (\d+), (\d+), (\d+), '(#[0-9a-f]{6})', '(.)'\)/g)]
    expect(inSql).toHaveLength(7)
    expect(inSql.map((m) => m.slice(1, 8))).toEqual(inDecisions.map((m) => m.slice(1, 8)))
    expect(inSql.map((m) => Number(m[3]))).toEqual([60, 90, 120, 180, 240, 270, 300])
  })
})

describe("the guards of the writers (Packet 13B)", () => {
  const apply = body("floors_apply")

  it("locks the state row and refuses a stale change before anything is written", () => {
    const stale = apply.indexOf("if st.version <> p_expected_version then")
    expect(apply.indexOf("from public.floor_state where user_id = uid for update;")).toBeGreaterThan(0)
    expect(stale).toBeGreaterThan(0)
    expect(stale).toBeLessThan(apply.search(/insert into|update public\./))
    expect(apply).toContain("set version = version + 1,")
  })

  it("takes only the days that follow the last closed day, none that is not over", () => {
    expect(apply).toContain("if (x ->> 'date')::date is distinct from prev + 1 then")
    expect(apply).toContain("if (x ->> 'date')::date > utc_today then")
    expect(apply).toContain("if (s ->> 'last_closed')::date is distinct from prev then")
  })

  it("never changes an ended attempt or what an attempt started with, and never counts backwards", () => {
    expect(apply).toContain("if cur.ended_on is not null then")
    for (const column of ["floor", "started_on", "target", "days", "skips"]) {
      expect(apply).toContain("cur." + column + " is distinct from")
    }
    expect(apply).toContain("(x ->> 'done')::integer < cur.done or (x ->> 'skips_used')::integer < cur.skips_used")
    expect(apply).toContain("raise exception 'BAD_CHANGE: moved_up_on went backwards';")
  })

  it("makes a change that was worked out from old settings stale, and leaves every attempt alone (F9)", () => {
    expect(body("floors_set_setting")).toContain("update public.floor_state set version = version + 1,")
    expect(body("floors_set_setting")).not.toContain("floor_attempts")
  })

  it("starts Floors only once", () => {
    expect(body("floors_start")).toContain("on conflict (user_id) do nothing")
    expect(body("floors_start")).toContain("if made is not null then")
  })
})

describe("the Floors verify file (Packet 13B)", () => {
  it("has 22 rows and says so", () => {
    expect(verify).toContain("Expected result: 22 rows.")
    expect(verify.match(/^select '/gm)).toHaveLength(22)
    expect(verify.match(/^union all$/gm)).toHaveLength(21)
  })

  it("expects the seed of the seven floors", () => {
    expect(verify).toContain("'60|90|120|180|240|270|300'")
    expect(verify).toContain("'14/1|21/1|28/2|35/2|42/3|49/3|56/3'")
  })
})
// AB:FLOORS.SQLTESTS:END
END FILE

## STEP 2: Check that the three files are exactly right
Run this ONE command (it prints one line per file: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("supabase/floors_schema.sql","supabase/floors_verify.sql","src/lib/floorsSql.test.ts")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these three lines:
```
supabase/floors_schema.sql f35b7057a42e88e61e33a4bd2a832f4f308db96096d39db95588210b436c150f
supabase/floors_verify.sql fb42e9c97f167b4973e8860f0e0679933fc9727db480cd55c6cd46c2f9992b4b
src/lib/floorsSql.test.ts e40cfaba4c86d54eaf4066cbcea07c14edcf0308f6b42579f93edf055e3c460b
```
If a fingerprint is different, or the command fails: STOP and report the RAW output and the output of `(Get-Content <path>).Count` for each different file. Do not fix the file. (Expected line counts: floors_schema.sql 403, floors_verify.sql 46, floorsSql.test.ts 179.)

## STEP 3: Edit the four documents
Do the edits in the order given. FIND is the text between BEGIN TEXT and END TEXT; it occurs exactly once. Replace it with the text of REPLACE WITH.

### EDIT DECISIONS_FLOORS.md 1
FIND:
BEGIN TEXT
P5 (targets in minutes) needs his answer before the database seed, Packet 13B.
END TEXT
REPLACE WITH:
BEGIN TEXT
P5 is answered (2026-12-11): the targets are minutes, 60 / 90 / 120 / 180 / 240 / 270 / 300.
END TEXT

### EDIT DECISIONS_FLOORS.md 2
FIND:
BEGIN TEXT
| 1 | First step | 30 | 14 | 1 | #989898 | . |
| 2 | Finding rhythm | 40 | 21 | 1 | #ae9a8d | ~ |
| 3 | Building heat | 45 | 28 | 2 | #c97152 | * |
| 4 | In the zone | 55 | 35 | 2 | #f0772d | o |
| 5 | Locked in | 65 | 42 | 3 | #f9a129 | # |
| 6 | Near the top | 70 | 49 | 3 | #f2cd6f | 8 |
| 7 | The summit | 75 | 56 | 3 | #fdf6d8 | M |
END TEXT
REPLACE WITH:
BEGIN TEXT
| 1 | First step | 60 | 14 | 1 | #989898 | . |
| 2 | Finding rhythm | 90 | 21 | 1 | #ae9a8d | ~ |
| 3 | Building heat | 120 | 28 | 2 | #c97152 | * |
| 4 | In the zone | 180 | 35 | 2 | #f0772d | o |
| 5 | Locked in | 240 | 42 | 3 | #f9a129 | # |
| 6 | Near the top | 270 | 49 | 3 | #f2cd6f | 8 |
| 7 | The summit | 300 | 56 | 3 | #fdf6d8 | M |
END TEXT

### EDIT DECISIONS_FLOORS.md 3
FIND:
BEGIN TEXT
Floor 1 = target 30, 14 days, 1 skip. Floor 3 = target 45, 28 days, 2 skips.
END TEXT
REPLACE WITH:
BEGIN TEXT
Floor 1 = target 30, 14 days, 1 skip. Floor 3 = target 45, 28 days, 2 skips. These are the numbers of the examples (the old points). Since P5 the seeded targets are minutes; the examples stay as written, because the rules only compare a score with a target.
END TEXT

### EDIT DECISIONS_FLOORS.md 4
FIND:
BEGIN TEXT
| 30 / 40 / 45 / 55 / 65 / 70 / 75 | From the next attempt |
END TEXT
REPLACE WITH:
BEGIN TEXT
| 60 / 90 / 120 / 180 / 240 / 270 / 300 | From the next attempt |
END TEXT

### EDIT DECISIONS_FLOORS.md 5
FIND:
BEGIN TEXT
## 8. Data (proposed; Supabase is provisional; Packet A finalises names and keys)
END TEXT
REPLACE WITH:
BEGIN TEXT
## 8. Data (finalised by Packet 13B: the names and keys are the ones in supabase/floors_schema.sql, which also has one small state row, floor_state)
END TEXT

### EDIT DECISIONS_FLOORS.md 6
FIND:
BEGIN TEXT
- Until he answers: Packet 13A (rules) needs nothing, and 13B is not written.
END TEXT
REPLACE WITH:
BEGIN TEXT
- ANSWERED on 2026-12-11 (the owner's "ok"): 60 / 90 / 120 / 180 / 240 / 270 / 300. Packet 13B seeds them, and the tables of sections 2 and 5 show them.
END TEXT

### EDIT DECISIONS_FLOORS.md 7
FIND:
BEGIN TEXT
2. Owner: answer P5 (before 13B). P1 to P4 stay defaults unless he objects.
END TEXT
REPLACE WITH:
BEGIN TEXT
2. P5 is answered (2026-12-11) and Packet 13B (the database) is written. P1 to P4 stay defaults unless he objects.
END TEXT

### EDIT CODE_MAP.md 1
FIND:
BEGIN TEXT
Built so far: only its rules (
END TEXT
REPLACE WITH:
BEGIN TEXT
Built so far: its rules (
END TEXT

### EDIT CODE_MAP.md 2
FIND:
BEGIN TEXT
No screen and no database yet (Packet 13A) |
END TEXT
REPLACE WITH:
BEGIN TEXT
Since Packet 13B also its database (supabase/floors_schema.sql, run by hand in Supabase). No screen and no call from the app yet |
END TEXT

### EDIT CODE_MAP.md 3
FIND:
BEGIN TEXT
they are settings (a later packet puts them in the database) |
END TEXT
REPLACE WITH:
BEGIN TEXT
they are settings, seeded by supabase/floors_schema.sql (AB:FLOORS.SQLTESTS) |
END TEXT

### EDIT CODE_MAP.md 4
FIND:
BEGIN TEXT
The tests of this tag are not tagged: `src/lib/floorsRules.test.ts`.
END TEXT
REPLACE WITH:
BEGIN TEXT
| `AB:FLOORS.SQLTESTS` | The Floors database (supabase/floors_schema.sql: the tables floor_settings, floor_state, floor_attempts, day_results and floor_events and the functions floors_default_settings, floors_load, floors_start, floors_set_setting and floors_apply; supabase/floors_verify.sql: the 22 rows that check it) and the tests that read the text of both files and compare the names, the fields and the seed with the rules | `src/lib/floorsSql.test.ts` | add tests; the SQL is run by hand in Supabase (CONNECTIONS.md C103) |
The tests of the tag AB:FLOORS.RULES are not tagged: `src/lib/floorsRules.test.ts`.
END TEXT

### EDIT CONNECTIONS.md 1
FIND:
BEGIN TEXT
### C101: The names of a day's result and of the events are written here and will be written again in the database
END TEXT
REPLACE WITH:
BEGIN TEXT
### C101: The names of a day's result and of the events are written in the rules and again in the database
END TEXT

### EDIT CONNECTIONS.md 2
FIND:
BEGIN TEXT
- Then also: the database packet (13B) writes the same names again in its checks (day_results.status, floor_events.type, floor_attempts.end_reason) and the app-calls packet (13C) writes them again where it reads the rows. When those packets are built, change the database in the same packet.
END TEXT
REPLACE WITH:
BEGIN TEXT
- Then also: supabase/floors_schema.sql writes the same names in its checks (day_results.status, floor_events.type, floor_attempts.end_reason), and src/lib/floorsSql.test.ts compares them with the rules (C103). The app-calls packet (13C) writes them again where it reads the rows. Change all places in the same packet.
END TEXT

### EDIT CONNECTIONS.md 3
FIND:
BEGIN TEXT
- Check by hand: nothing yet. After Packet 13B compare the checks in the database with these names.
END TEXT
REPLACE WITH:
BEGIN TEXT
- Check by hand: after a change of a name, see C103 (the SQL is run again by hand).
END TEXT

### EDIT CONNECTIONS.md 4
FIND:
BEGIN TEXT
## Things to know (no check is possible)
END TEXT
REPLACE WITH:
BEGIN TEXT
### C103: The Floors database holds what the rules produce: the names, the fields and the seed are written twice
- Tags: `AB:FLOORS.RULES`, `AB:FLOORS.SQLTESTS`
- If you change: a field of FloorsState, FloorSetting, FloorAttempt, DayResult or FloorEvent in floorsRules.ts, a status, an event type or an end reason, a target, number of days, number of skips, name, colour or glyph in DECISIONS_FLOORS.md section 2, or the name or arguments of a function in supabase/floors_schema.sql
- Then also: change supabase/floors_schema.sql, supabase/floors_verify.sql and src/lib/floorsSql.test.ts in the same packet, and the owner runs the SQL again by hand. "create table if not exists" does not change a table that is already there: a new column or a changed check needs its own ALTER TABLE line. A changed seed does not change the floors of a person who has already started: that is floors_set_setting.
- If you forget: the database refuses what the rules produce, or drops a field, and the floors of the app and of the database drift apart.
- Anchor: `AB:FLOORS.SQLTESTS @ src/lib/floorsSql.test.ts = describe("the Floors SQL file agrees with the rules (Packet 13B)", () => {`
- Anchor: `AB:FLOORS.RULES @ src/lib/floorsRules.ts = export type FloorSetting = { floor: number; target: number; days: number; skips: number }`
- Anchor: `AB:FLOORS.RULES @ src/lib/floorsRules.ts = export type FloorAttempt = {`
- Anchor: `AB:FLOORS.RULES @ src/lib/floorsRules.ts = export type FloorsState = {`
- Check by hand: after any change in supabase/floors_schema.sql run npm test, run the SQL in the Supabase SQL Editor, then supabase/floors_verify.sql: in all 22 rows result and expect are the same.

## Things to know (no check is possible)
END TEXT

### EDIT PROGRESS.md 1
FIND:
BEGIN TEXT
Nothing in the app uses it yet; the database is Packet 13B.
END TEXT
REPLACE WITH:
BEGIN TEXT
Nothing in the app uses it yet; the database is Packet 13B.
- Packet 13B: the Floors database (supabase/floors_schema.sql and supabase/floors_verify.sql; src/lib/floorsSql.test.ts, 16 tests; CODE_MAP.md AB:FLOORS.SQLTESTS; CONNECTIONS.md C103). Five tables (floor_settings, floor_state, floor_attempts, day_results, floor_events): a person reads only their own rows and writes nothing directly. Five functions (floors_default_settings, floors_load, floors_start, floors_set_setting, floors_apply). The rules stay in src/lib/floorsRules.ts: the database stores what they produce, refuses a change worked out from an old view (STALE) and never changes a closed day. P5 is answered: the targets are 60 / 90 / 120 / 180 / 240 / 270 / 300 minutes. Nothing in the app calls the database yet (Packet 13C).
END TEXT

### EDIT PROGRESS.md 2
FIND:
BEGIN TEXT
- Packet 13B (the Floors database) waits for the owner's answer to P5 in DECISIONS_FLOORS.md section 10: the targets are minutes now, and the planner recommends 60 / 90 / 120 / 180 / 240 / 270 / 300 for the seven floors (Days and Skips stay as locked).
END TEXT
REPLACE WITH:
BEGIN TEXT
- Owner runs supabase/floors_schema.sql and then supabase/floors_verify.sql in the Supabase SQL Editor (Packet 13B). In all 22 rows of the second, result and expect must be the same.
END TEXT

## STEP 4: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 97 tags, 211 places` and `CONNECTIONS OK: 103 connections, 1002 anchors, 464 classes, 139 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  92 passed (92)` and `Tests  3914 passed (3914)`.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
6. Stage by name only (never `git add .`): `git add supabase/floors_schema.sql supabase/floors_verify.sql src/lib/floorsSql.test.ts DECISIONS_FLOORS.md CODE_MAP.md CONNECTIONS.md PROGRESS.md`
   If `packets/PACKET_13B_FLOORS_DATABASE.md` exists in the project, also add it by name.
7. `git commit -m "13B: Floors database (SQL not yet run in Supabase)"`
8. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The three fingerprint lines of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines, the same untracked files as in Step 0 (no line of any other kind).

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE 13B`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND (Supabase dashboard)
Use the SAME Supabase project whose address is in your `.env`.
1. SQL Editor, New query. Copy ALL of `supabase/floors_schema.sql`, paste, Run. Expected: "Success. No rows returned". If Supabase first warns about a destructive operation, that is the `drop policy if exists` lines: they remove and remake the read rules of these new tables only. A red error: send the full text and run nothing else.
2. New query. Copy ALL of `supabase/floors_verify.sql`, paste, Run. Expected: 22 rows, and in every row `result` equals `expect`.
3. Send the planner that table. This packet PASSES only when all 22 rows match.

Running this does NOT start Floors. It only makes empty tables. Day 1 is set the first time the app calls `floors_start`.

## FOR THE PLANNER AND LATER PACKETS: what the functions do
- `floors_load()`: the whole state of the signed-in person in one answer, or `{"started": false}`.
- `floors_start(day)`: the seven settings, the state and attempt 1 on floor 1. A second call changes nothing.
- `floors_set_setting(floor, target, days, skips)`: applies from the next attempt.
- `floors_apply(version, change)`: the only writer of the state. Answers `STALE` when the app's view is old; then the app loads and works it out again.
- `floors_default_settings()`: the seed.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
1. The database does not judge a day. The app does, with the tested rules, so there is one copy of the rules. The database trusts the signed-in person's own app and guards against stale, repeated, out-of-order and backwards writes.
2. One small table more than section 8 named: `floor_state` (the version, the last closed day, the pending skip, ready, summit).
3. Limits that only guard writing: target 1 to 1440 minutes, 1 to 365 days, skips fewer than days, a floor name up to 40 characters.
4. The snapshot that CORRECT A DAY needs is not stored. Packet 13K must add its own writer for it.
5. Nothing in the app can reset Floors.
6. For Packet 13C: `floors_start` is called only once there is a screen to show (13D), so that day 1 does not begin unseen and fill with misses.

## WHAT WAS TESTED AND WHAT WAS NOT (planner, honest)
- Tested on a scratch PostgreSQL 16 with stand-ins for Supabase's `auth` schema and roles: the SQL file runs twice cleanly; the 22 verify rows match; 24 simulated lives of up to 600 days send the output of the real rules through the database and compare the two after each step (62849 checks, 0 failures); 107 checks of refusals and permissions; 5 checks on the real clock; two connections writing at the same moment (the second gets STALE, a double start makes one Floors).
- The checks can fail: 12 deliberate breaks of the SQL were all caught by them, and 7 deliberate breaks made the new test file fail. It passes with Windows line endings.
- NOT TESTED: real Supabase (its Postgres version, its `auth` schema, the API layer); any call from the app (there is none yet); a phone or a browser; the PowerShell commands of this packet (the fingerprints were worked out in the sandbox with the same method). `npm test` only reads the TEXT of the SQL: the real database is checked by Part 2.
