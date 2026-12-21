-- ASHBORN Floors database (Packet 13B). Run ONCE in the Supabase SQL Editor (safe to run again).
-- It needs nothing from the timer files. Floors reads the day number of a day through timer_day_score (supabase/day_score.sql) in the app (Packet 13C), never in here.
-- The RULES of Floors (what a hit, a skip and a miss are, the catch-up close, SKIP TODAY, Move Up) are NOT in this file. They are in src/lib/floorsRules.ts: one copy only
-- (DECISIONS_FLOORS.md, CONNECTIONS.md C103). This file stores what the rules produce, and it guards the writing.
--
-- Who writes: only floors_start, floors_set_setting, floors_set_good_from and floors_apply (all four security definer). Nobody writes a table directly.
-- A closed day is written once and no function here changes or deletes it (F10). A setting change never touches an attempt that has started (F9).
-- Every change of the state goes through floors_apply in ONE transaction and is refused as STALE when the state moved on since the app read it
-- (two devices, a retry, a second press of Move Up). The app then reads the state again and works it out again.
--
-- Names in the answers: the column "day" of day_results and floor_events is the key "date" in the answers of floors_load, because the rules call it date.
-- Numbers that are PLACEHOLDERS (cheap to change; they only guard the writing, the rules do not read them):
--   1 to 1440 = a target in minutes (a day has 1440 minutes)
--   1 to 365  = the days of a window; skips are 0 up to (days - 1)
--   40        = the longest name of a floor
--   1 to 1440 = good_from, the minutes typed for a GOOD day on a floor (Day colour, 20 Dec 2026). It is NOT a rule of Floors: no attempt copies it and no rule reads it. It is empty (null) until a number is typed.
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
  good_from integer check (good_from between 1 and 1440),
  updated_at timestamptz not null default now(),
  primary key (user_id, floor),
  check (skips < days)
);

-- 1b. For a database where floor_settings was made before good_from existed (safe to run again: it does nothing when the column is there).
alter table public.floor_settings add column if not exists good_from integer check (good_from between 1 and 1440);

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
--    A setting has: floor, name, target, days, skips, colour, glyph, good_from (null while none is typed). An attempt has: id, floor, started_on, target, days, skips, done, skips_used, ended_on, end_reason.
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
    'settings', (select coalesce(jsonb_agg(jsonb_build_object('floor', f.floor, 'name', f.name, 'target', f.target, 'days', f.days, 'skips', f.skips, 'colour', f.colour, 'glyph', f.glyph, 'good_from', f.good_from) order by f.floor), '[]'::jsonb)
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

-- 10b. floors_set_good_from(floor, good_from): sets the minutes from which a day on one floor is GOOD (Day colour, 20 Dec 2026), or empties them with null
--     (then GOOD is the target of the next floor, worked out in the app: conditionCutoffsForDay). It is not a rule of Floors: it changes no attempt, no result and NOT the version,
--     so a change that is on its way from another device is not made stale by it. It applies to every day of that floor at once.
--     Errors: NOT_SIGNED_IN, BAD_SETTING (a floor that is null, or a number outside 1 to 1440), NOT_STARTED, BAD_FLOOR.
create or replace function public.floors_set_good_from(p_floor integer, p_good_from integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_floor is null or (p_good_from is not null and p_good_from not between 1 and 1440) then
    raise exception 'BAD_SETTING';
  end if;
  perform 1 from public.floor_state where user_id = uid;
  if not found then
    raise exception 'NOT_STARTED';
  end if;
  update public.floor_settings
  set good_from = p_good_from, updated_at = now()
  where user_id = uid and floor = p_floor;
  if not found then
    raise exception 'BAD_FLOOR';
  end if;
  return jsonb_build_object('ok', true);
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
revoke all on function public.floors_set_good_from(integer, integer) from public, anon;
revoke all on function public.floors_apply(integer, jsonb) from public, anon;
grant execute on function public.floors_default_settings() to authenticated;
grant execute on function public.floors_load() to authenticated;
grant execute on function public.floors_start(date) to authenticated;
grant execute on function public.floors_set_setting(integer, integer, integer, integer) to authenticated;
grant execute on function public.floors_set_good_from(integer, integer) to authenticated;
grant execute on function public.floors_apply(integer, jsonb) to authenticated;