-- ASHBORN The Oath database. Run ONCE in the Supabase SQL Editor (safe to run again).
-- This file holds NO message text and says nothing about what the Oath is for. The messages are loaded by a separate private file that is never put in git.
-- Time rules (as the Pro Timer): every time is taken from the SERVER clock (now()), never from a phone or PC clock.
-- The day of the daily counters is the LOCAL day of the person's time zone (sent by the app, e.g. Asia/Kolkata); a new day starts at local midnight.
-- The Oath stopwatch does not pause. It runs from the moment the oath is taken until it is broken.

-- 1. The runs: one row per oath taken. A run with no end is the oath that is kept right now.
--    A run that lasted under 60 seconds is deleted when it is broken (it is not counted). The best run is the longest finished one.
--    outside_until = the end of the "go outside for 1 hour" countdown, or NULL. trigger = what led to the slip (asked after it), or NULL.
create table if not exists public.oath_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  tz text not null,
  ended_at timestamptz,
  seconds integer,
  trigger text,
  outside_until timestamptz,
  constraint oath_runs_end_shape check ((ended_at is null) = (seconds is null)),
  constraint oath_runs_time_order check (ended_at is null or ended_at > started_at),
  constraint oath_runs_seconds_fit check (seconds is null or seconds = floor(extract(epoch from (ended_at - started_at)))),
  constraint oath_runs_min_length check (seconds is null or seconds >= 60),
  constraint oath_runs_trigger_shape check (trigger is null or trigger in ('bored', 'stressed', 'lonely', 'tired', 'late_night')),
  constraint oath_runs_trigger_after_end check (trigger is null or ended_at is not null)
);

-- At most ONE open run per person.
create unique index if not exists oath_runs_one_open_idx on public.oath_runs (user_id) where ended_at is null;
create index if not exists oath_runs_user_ended_idx on public.oath_runs (user_id, ended_at);

-- 2. The daily counters: one row per person per local day.
--    water = water drunk in steps of 200 ml (panel 0 to 12, 4 steps = one 800 ml bottle), face = times the face was washed, sleep_half_hours = hours slept in steps of half an hour (14 = 7 hours), NULL = not entered.
--    Water and face belong to the day they are entered on (today). Sleep belongs to the day BEFORE the day it is entered on: on the 19th the panel asks how long he slept on the 18th, and that answer is written into the row of the 18th
--    (a night is only known once it is over). So the row of a day holds that day's water and face, and that day's sleep, which was entered the day after.
create table if not exists public.oath_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  water integer not null default 0,
  sleep_half_hours integer,
  face integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, day),
  constraint oath_days_water_range check (water between 0 and 30),
  constraint oath_days_face_range check (face between 0 and 30),
  constraint oath_days_sleep_range check (sleep_half_hours is null or sleep_half_hours between 0 and 48)
);

-- 3. The messages. The table is created here, EMPTY. The text is loaded by the private seed file (run by hand, never in git).
--    step = which moment of the flow shows it: first, second, aggressive or restart.
--    min_seconds / max_seconds = a time band (kept time from min up to but not including max; max NULL = no upper end), or both NULL = always eligible.
--    needs_time / needs_best are worked out from the text: a message with the best-time slot is only shown once a finished run exists.
create table if not exists public.oath_messages (
  id integer generated always as identity primary key,
  bank text not null,
  num integer not null,
  step text not null,
  title text not null,
  body text not null,
  min_seconds integer,
  max_seconds integer,
  needs_time boolean generated always as (position('{time}' in body) > 0 or position('{time}' in title) > 0) stored,
  needs_best boolean generated always as (position('{best_time}' in body) > 0 or position('{best_time}' in title) > 0) stored,
  constraint oath_messages_bank_num_key unique (bank, num),
  constraint oath_messages_step_shape check (step in ('first', 'second', 'aggressive', 'restart')),
  constraint oath_messages_band_shape check ((min_seconds is null and max_seconds is null) or (min_seconds is not null and min_seconds >= 0 and (max_seconds is null or max_seconds > min_seconds)))
);

-- 4. The last message shown per person and step, so the same message never comes twice in a row.
create table if not exists public.oath_shown (
  user_id uuid not null references auth.users (id) on delete cascade,
  step text not null,
  message_id integer not null references public.oath_messages (id) on delete cascade,
  shown_at timestamptz not null default now(),
  primary key (user_id, step)
);

-- 5. Row-level security. The app can READ its own runs and days. It can never read the messages table or the shown table;
--    the messages reach the app one at a time through oath_pick_message. Everything else is written by the functions below.
alter table public.oath_runs enable row level security;
alter table public.oath_days enable row level security;
alter table public.oath_messages enable row level security;
alter table public.oath_shown enable row level security;

drop policy if exists oath_runs_select_own on public.oath_runs;
create policy oath_runs_select_own on public.oath_runs
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists oath_days_select_own on public.oath_days;
create policy oath_days_select_own on public.oath_days
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.oath_runs from public, anon, authenticated;
revoke all on public.oath_days from public, anon, authenticated;
revoke all on public.oath_messages from public, anon, authenticated;
revoke all on public.oath_shown from public, anon, authenticated;
grant select on public.oath_runs to authenticated;
grant select on public.oath_days to authenticated;

-- 6. Helper: the longest finished run of a person, in seconds (NULL when there is none).
create or replace function public.oath_best_seconds(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select max(seconds) from public.oath_runs where user_id = p_user and ended_at is not null
$$;

-- 7. Helper: one run as JSON.
create or replace function public.oath_run_json(r public.oath_runs)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('id', r.id, 'started_at', r.started_at, 'tz', r.tz, 'outside_until', r.outside_until)
$$;

-- 8. oath_state(tz): everything the screen needs in one call: server time, the open run (or null), the best run, and today's counters.
create or replace function public.oath_state(p_tz text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.oath_runs;
  d public.oath_days;
  y public.oath_days;
  v_day date;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'BAD_TIMEZONE';
  end if;
  v_day := (now() at time zone p_tz)::date;
  select * into r from public.oath_runs where user_id = auth.uid() and ended_at is null;
  select * into d from public.oath_days where user_id = auth.uid() and day = v_day;
  select * into y from public.oath_days where user_id = auth.uid() and day = v_day - 1;
  -- day = today: water and face of today. sleep_day = yesterday and sleep_half_hours = the sleep of YESTERDAY (it is entered the day after).
  return jsonb_build_object(
    'server_now', now(),
    'run', case when r.id is null then null else public.oath_run_json(r) end,
    'best_seconds', public.oath_best_seconds(auth.uid()),
    'day', jsonb_build_object('day', v_day, 'water', coalesce(d.water, 0), 'face', coalesce(d.face, 0), 'sleep_day', v_day - 1, 'sleep_half_hours', y.sleep_half_hours)
  );
end
$$;

-- 9. oath_take(tz): takes the oath now. Error ALREADY_TAKEN if one is kept already.
create or replace function public.oath_take(p_tz text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.oath_runs;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'BAD_TIMEZONE';
  end if;
  insert into public.oath_runs (user_id, tz) values (auth.uid(), p_tz)
  on conflict (user_id) where ended_at is null do nothing
  returning * into r;
  if r.id is null then
    raise exception 'ALREADY_TAKEN';
  end if;
  return jsonb_build_object('server_now', now(), 'run', public.oath_run_json(r), 'best_seconds', public.oath_best_seconds(auth.uid()));
end
$$;

-- 10. oath_break(trigger): breaks the oath now. The run is saved when it lasted 60 seconds or more, otherwise it is deleted (saved = false).
--     The optional trigger is one of bored, stressed, lonely, tired, late_night. Errors: NOT_TAKEN, BAD_TRIGGER.
--     is_new_best = this run is longer than every finished run before it.
create or replace function public.oath_break(p_trigger text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.oath_runs;
  v_secs integer;
  v_prev_best integer;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_trigger is not null and p_trigger not in ('bored', 'stressed', 'lonely', 'tired', 'late_night') then
    raise exception 'BAD_TRIGGER';
  end if;
  select * into r from public.oath_runs where user_id = auth.uid() and ended_at is null for update;
  if r.id is null then
    raise exception 'NOT_TAKEN';
  end if;
  v_secs := floor(extract(epoch from (now() - r.started_at)))::integer;
  v_prev_best := public.oath_best_seconds(auth.uid());
  if v_secs < 60 then
    delete from public.oath_runs where id = r.id;
    return jsonb_build_object('server_now', now(), 'saved', false, 'run_id', null, 'seconds', v_secs, 'best_seconds', v_prev_best, 'is_new_best', false);
  end if;
  update public.oath_runs
     set ended_at = now(), seconds = v_secs, trigger = p_trigger, outside_until = null
   where id = r.id;
  return jsonb_build_object(
    'server_now', now(),
    'saved', true,
    'run_id', r.id,
    'seconds', v_secs,
    'best_seconds', greatest(v_secs, coalesce(v_prev_best, 0)),
    'is_new_best', v_secs > coalesce(v_prev_best, 0)
  );
end
$$;

-- 11. oath_set_trigger(run id, trigger): saves the trigger of a finished run (asked after the slip). Errors: BAD_TRIGGER, RUN_NOT_FOUND.
create or replace function public.oath_set_trigger(p_run_id uuid, p_trigger text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_trigger is null or p_trigger not in ('bored', 'stressed', 'lonely', 'tired', 'late_night') then
    raise exception 'BAD_TRIGGER';
  end if;
  update public.oath_runs set trigger = p_trigger
   where id = p_run_id and user_id = auth.uid() and ended_at is not null
   returning id into v_id;
  if v_id is null then
    raise exception 'RUN_NOT_FOUND';
  end if;
  return jsonb_build_object('run_id', v_id, 'trigger', p_trigger);
end
$$;

-- 12. oath_outside(): starts the "go outside for 1 hour" countdown on the open run (the stopwatch keeps running).
--     Errors: NOT_TAKEN, OUTSIDE_RUNNING (an hour is already counting).
create or replace function public.oath_outside()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.oath_runs;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  select * into r from public.oath_runs where user_id = auth.uid() and ended_at is null for update;
  if r.id is null then
    raise exception 'NOT_TAKEN';
  end if;
  if r.outside_until is not null and r.outside_until > now() then
    raise exception 'OUTSIDE_RUNNING';
  end if;
  update public.oath_runs set outside_until = now() + interval '1 hour' where id = r.id returning * into r;
  return jsonb_build_object('server_now', now(), 'run', public.oath_run_json(r));
end
$$;

-- 13. oath_day_set(tz, water, sleep, face): sets the counters. Only the values that are sent change.
--     Water and face are written into TODAY's row (today = the local day of tz). Sleep is written into YESTERDAY's row (the day before today): a night is only known once it is over,
--     so the panel asks how long he slept yesterday. The answer holds the sleep of the day SLEEP_DAY and is sent back with the day of today.
--     Water and face go 0 to 30, sleep goes 0 to 48 half hours. Errors: BAD_TIMEZONE, BAD_COUNT.
create or replace function public.oath_day_set(p_tz text, p_water integer default null, p_sleep_half_hours integer default null, p_face integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.oath_days;
  y public.oath_days;
  v_day date;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'BAD_TIMEZONE';
  end if;
  if (p_water is not null and p_water not between 0 and 30)
     or (p_face is not null and p_face not between 0 and 30)
     or (p_sleep_half_hours is not null and p_sleep_half_hours not between 0 and 48) then
    raise exception 'BAD_COUNT';
  end if;
  v_day := (now() at time zone p_tz)::date;
  -- water and face: today's row (it is only touched when one of the two is sent)
  if p_water is not null or p_face is not null then
    insert into public.oath_days (user_id, day, water, face)
    values (auth.uid(), v_day, coalesce(p_water, 0), coalesce(p_face, 0))
    on conflict (user_id, day) do update set
      water = coalesce(p_water, public.oath_days.water),
      face = coalesce(p_face, public.oath_days.face),
      updated_at = now();
  end if;
  -- sleep: yesterday's row (the water and face of that row are never touched)
  if p_sleep_half_hours is not null then
    insert into public.oath_days (user_id, day, sleep_half_hours)
    values (auth.uid(), v_day - 1, p_sleep_half_hours)
    on conflict (user_id, day) do update set
      sleep_half_hours = p_sleep_half_hours,
      updated_at = now();
  end if;
  select * into d from public.oath_days where user_id = auth.uid() and day = v_day;
  select * into y from public.oath_days where user_id = auth.uid() and day = v_day - 1;
  return jsonb_build_object('server_now', now(), 'day', jsonb_build_object('day', v_day, 'water', coalesce(d.water, 0), 'face', coalesce(d.face, 0), 'sleep_day', v_day - 1, 'sleep_half_hours', y.sleep_half_hours));
end
$$;

-- 14. oath_pick_message(step): serves ONE message for a moment of the flow (first, second, aggressive, restart). The text still holds its slots
--     ({time}, {best_time}); the app fills them. Rules (DEFAULTS, cheap to change):
--     - never the same message as the last one shown for that step (unless it is the only one there is);
--     - a message with the best-time slot is only served once a finished run exists;
--     - first, second and aggressive need an open run (error NOT_TAKEN); restart does not;
--     - no message is preferred: every message that may be shown right now has the same chance. May be shown = it has no time band, or the time kept sits in its band
--       (from min up to, not including, max); and, if it holds the best-time slot, a finished run exists. These two are the only filters, they stop a message from naming a wrong time or showing an empty slot.
--     Errors: BAD_STEP, NOT_TAKEN, NO_MESSAGE (nothing is loaded for that step).
create or replace function public.oath_pick_message(p_step text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.oath_runs;
  m public.oath_messages;
  v_secs integer;
  v_best integer;
  v_last integer;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_step is null or p_step not in ('first', 'second', 'aggressive', 'restart') then
    raise exception 'BAD_STEP';
  end if;
  select * into r from public.oath_runs where user_id = auth.uid() and ended_at is null;
  if p_step = 'restart' then
    select seconds into v_secs from public.oath_runs
     where user_id = auth.uid() and ended_at is not null order by ended_at desc limit 1;
  else
    if r.id is null then
      raise exception 'NOT_TAKEN';
    end if;
    v_secs := floor(extract(epoch from (now() - r.started_at)))::integer;
  end if;
  v_best := public.oath_best_seconds(auth.uid());
  select message_id into v_last from public.oath_shown where user_id = auth.uid() and step = p_step;

  select * into m from public.oath_messages x
   where x.step = p_step
     and (not x.needs_best or v_best is not null)
     and x.id is distinct from v_last
     and (x.min_seconds is null or (v_secs >= x.min_seconds and (x.max_seconds is null or v_secs < x.max_seconds)))
   order by random() limit 1;
  if m.id is null then
    -- the only message that may be shown is the one shown last: show it again rather than nothing
    select * into m from public.oath_messages x
     where x.step = p_step
       and (not x.needs_best or v_best is not null)
       and (x.min_seconds is null or (v_secs >= x.min_seconds and (x.max_seconds is null or v_secs < x.max_seconds)))
     order by random() limit 1;
  end if;
  if m.id is null then
    raise exception 'NO_MESSAGE';
  end if;

  insert into public.oath_shown (user_id, step, message_id) values (auth.uid(), p_step, m.id)
  on conflict (user_id, step) do update set message_id = excluded.message_id, shown_at = now();

  return jsonb_build_object(
    'server_now', now(),
    'step', p_step,
    'id', m.id,
    'bank', m.bank,
    'num', m.num,
    'title', m.title,
    'body', m.body,
    'needs_time', m.needs_time,
    'needs_best', m.needs_best,
    'run_seconds', v_secs,
    'best_seconds', v_best
  );
end
$$;

-- 15. Who may call what: only a signed-in person. The two helpers are for the functions above only.
revoke all on function public.oath_best_seconds(uuid) from public, anon, authenticated;
revoke all on function public.oath_run_json(public.oath_runs) from public, anon, authenticated;
revoke all on function public.oath_state(text) from public, anon;
revoke all on function public.oath_take(text) from public, anon;
revoke all on function public.oath_break(text) from public, anon;
revoke all on function public.oath_set_trigger(uuid, text) from public, anon;
revoke all on function public.oath_outside() from public, anon;
revoke all on function public.oath_day_set(text, integer, integer, integer) from public, anon;
revoke all on function public.oath_pick_message(text) from public, anon;
grant execute on function public.oath_state(text) to authenticated;
grant execute on function public.oath_take(text) to authenticated;
grant execute on function public.oath_break(text) to authenticated;
grant execute on function public.oath_set_trigger(uuid, text) to authenticated;
grant execute on function public.oath_outside() to authenticated;
grant execute on function public.oath_day_set(text, integer, integer, integer) to authenticated;
grant execute on function public.oath_pick_message(text) to authenticated;
