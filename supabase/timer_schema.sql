-- ASHBORN Pro Timer database. Run ONCE in the Supabase SQL Editor (safe to run again).
-- Time rules: every time is taken from the SERVER clock (now()), never from a phone or PC clock.
-- The day of a session is the LOCAL day of the person's time zone (sent by the app, e.g. Asia/Kolkata).
-- A session that is still running at local midnight is ended at 12:00 (midnight) when it is ended.
-- Quality (meh / solid / deep / flow) is NOT stored; it is worked out from the minutes in the app.
-- The pause log (Packet 09A): every pause is written down with the server time it began and the server time it ended, and the person's time zone is saved with each session. See 2b.
-- Session tags (Packet 10A): a person has tags (names for sessions, at most 10 live ones); the tag chosen before Start is saved with the session. No tag = Freestyle. The tag never changes the day score. See 2c and 11b.
-- Learn labels (Packet B1): a session can carry a learn label (what it works on, the source, the kind: first pass, review or redo), and a saved redo run says whether it was finished. One label per session: a tag or a learn label, never both. The label rule lives in learn_check_label (learn_schema.sql), so run learn_schema.sql AFTER this file. See 2d, timer_start and timer_end.
-- The switch log (Packet C2): a learn session can change the source it learns from while it runs (Coursera to own practice and back). Each change is written down in the list sides with the server time and the active seconds at that moment. See 2e and timer_switch_side.

-- 1. Finished sessions (one row per saved session; sessions under 60 seconds are never saved).
create table if not exists public.timer_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  active_seconds integer not null,
  constraint timer_sessions_min_length check (active_seconds >= 60),
  constraint timer_sessions_time_order check (ended_at > started_at),
  constraint timer_sessions_fits_in_time check (active_seconds <= ceil(extract(epoch from (ended_at - started_at))))
);

create index if not exists timer_sessions_user_day_idx on public.timer_sessions (user_id, day);

-- 2. The running session (at most ONE row per person: the primary key is the person).
create table if not exists public.timer_running (
  user_id uuid primary key references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  tz text not null,
  status text not null default 'running' check (status in ('running', 'paused')),
  paused_at timestamptz,
  paused_seconds numeric not null default 0 check (paused_seconds >= 0),
  constraint timer_running_pause_shape check ((status = 'paused') = (paused_at is not null))
);

-- 2b. The pause log and the time zone of a session (Packet 09A). Safe to run again.
--     pauses = a JSON list, oldest first, one entry per pause: {"from": <server time the pause began>, "to": <server time it ended>}.
--     In timer_running it starts as an empty list and one entry is added at every Resume (timer_resume).
--     In timer_sessions it is copied from timer_running when the session is saved (timer_end). A pause that is still open when
--     the session ends is closed at the end moment of the session. tz = the time zone the session was started in.
--     A session saved BEFORE this packet has NULL in pauses and in tz. NULL means "not known"; an empty list means "no pause".
alter table public.timer_running add column if not exists pauses jsonb not null default '[]'::jsonb;
alter table public.timer_sessions add column if not exists pauses jsonb;
alter table public.timer_sessions add column if not exists tz text;

alter table public.timer_running drop constraint if exists timer_running_pauses_is_list;
alter table public.timer_running add constraint timer_running_pauses_is_list check (jsonb_typeof(pauses) = 'array');
alter table public.timer_sessions drop constraint if exists timer_sessions_pauses_is_list;
alter table public.timer_sessions add constraint timer_sessions_pauses_is_list check (pauses is null or jsonb_typeof(pauses) = 'array');

-- 2c. Session tags (Packet 10A). Safe to run again.
--     timer_tags = the tags of a person. A tag is never deleted: Archive sets archived_at. A session points to its tag by id,
--     so it keeps the tag when the tag is archived, and shows the new name when the tag is renamed.
--     tag_id in timer_running = the tag chosen before Start; timer_end copies it into timer_sessions.tag_id.
--     NULL in tag_id means Freestyle, or a session saved before this packet. No default: the tag is never guessed.
--     Rules (DEFAULTS of Packet 10A, cheap to change): a name is 1 to 20 characters with no spaces at the ends and no control
--     character; the name Freestyle (any capitals) is reserved; one live tag per name whatever the capitals; at most 10 live tags (11b).
create table if not exists public.timer_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint timer_tags_name_shape check (name = btrim(name) and char_length(name) between 1 and 20 and name !~ '[[:cntrl:]]' and lower(name) <> 'freestyle')
);
create unique index if not exists timer_tags_user_name_live_idx on public.timer_tags (user_id, lower(name)) where archived_at is null;
alter table public.timer_running add column if not exists tag_id uuid references public.timer_tags (id);
alter table public.timer_sessions add column if not exists tag_id uuid references public.timer_tags (id);

-- 2d. Learn labels (Packet B1, DECISIONS_LEARN.md 19g with the changes of 29 Nov 2026). Safe to run again.
--     learn_what     = the item or the gate: 'item:PY-13' or 'gate:PYG-4' (the gate TAG; learn_gates in learn_schema.sql maps it to the region), or NULL.
--     learn_via      = the source path ('own', 'coursera/ibm-python/m1/1.3'), or NULL. Only its SHAPE is checked: a new source is never a SQL change.
--     learn_kind     = 'first' (first pass), 'review' (the item is done, working on it again) or 'redo' (a timed run of a done item or a passed gate). NULL exactly when learn_what is NULL.
--     learn_finished = a SAVED session only, and only for kind 'redo': true when the person ended the run as Finished, false when he stopped it. NULL otherwise.
--     One label per session: a timer tag (tag_id) and learn fields never go together. A session saved before this packet has NULL in all of them.
alter table public.timer_running add column if not exists learn_what text;
alter table public.timer_running add column if not exists learn_via text;
alter table public.timer_running add column if not exists learn_kind text;
alter table public.timer_sessions add column if not exists learn_what text;
alter table public.timer_sessions add column if not exists learn_via text;
alter table public.timer_sessions add column if not exists learn_kind text;
alter table public.timer_sessions add column if not exists learn_finished boolean;

alter table public.timer_running drop constraint if exists timer_running_learn_what_shape;
alter table public.timer_running add constraint timer_running_learn_what_shape check (learn_what is null or learn_what ~ '^(item:[A-Z]{2}-[0-9]{1,3}|gate:[A-Z]{2}G-[0-9]{1,2})$');
alter table public.timer_running drop constraint if exists timer_running_learn_via_shape;
alter table public.timer_running add constraint timer_running_learn_via_shape check (learn_via is null or (char_length(learn_via) <= 80 and learn_via ~ '^[a-z0-9][a-z0-9.-]*(/[a-z0-9][a-z0-9.-]*)*$'));
alter table public.timer_running drop constraint if exists timer_running_learn_kind_shape;
alter table public.timer_running add constraint timer_running_learn_kind_shape check (learn_kind is null or learn_kind in ('first', 'review', 'redo'));
alter table public.timer_running drop constraint if exists timer_running_learn_kind_with_what;
alter table public.timer_running add constraint timer_running_learn_kind_with_what check ((learn_kind is null) = (learn_what is null));
alter table public.timer_running drop constraint if exists timer_running_one_label;
alter table public.timer_running add constraint timer_running_one_label check (tag_id is null or (learn_what is null and learn_via is null));

alter table public.timer_sessions drop constraint if exists timer_sessions_learn_what_shape;
alter table public.timer_sessions add constraint timer_sessions_learn_what_shape check (learn_what is null or learn_what ~ '^(item:[A-Z]{2}-[0-9]{1,3}|gate:[A-Z]{2}G-[0-9]{1,2})$');
alter table public.timer_sessions drop constraint if exists timer_sessions_learn_via_shape;
alter table public.timer_sessions add constraint timer_sessions_learn_via_shape check (learn_via is null or (char_length(learn_via) <= 80 and learn_via ~ '^[a-z0-9][a-z0-9.-]*(/[a-z0-9][a-z0-9.-]*)*$'));
alter table public.timer_sessions drop constraint if exists timer_sessions_learn_kind_shape;
alter table public.timer_sessions add constraint timer_sessions_learn_kind_shape check (learn_kind is null or learn_kind in ('first', 'review', 'redo'));
alter table public.timer_sessions drop constraint if exists timer_sessions_learn_kind_with_what;
alter table public.timer_sessions add constraint timer_sessions_learn_kind_with_what check ((learn_kind is null) = (learn_what is null));
alter table public.timer_sessions drop constraint if exists timer_sessions_learn_finished_only_redo;
alter table public.timer_sessions add constraint timer_sessions_learn_finished_only_redo check (learn_finished is null or coalesce(learn_kind = 'redo', false));
alter table public.timer_sessions drop constraint if exists timer_sessions_one_label;
alter table public.timer_sessions add constraint timer_sessions_one_label check (tag_id is null or (learn_what is null and learn_via is null));

-- 2e. The switch log (Packet C2). Safe to run again.
--     sides = a JSON list, oldest first, one entry per change of source while the session ran: {"at": <server time>, "secs": <active seconds of the session at that moment>, "via": <the new source path>}.
--     The source the session STARTED with stays in learn_via; the source NOW is the via of the last entry (learn_via when the list is empty). The seconds on each side are the stretches between the "secs" marks.
--     timer_switch_side adds an entry (only while the session runs and has a learn label). timer_end copies the list into timer_sessions. learn_time_use adds the seconds up per side.
--     A session saved before this packet has NULL in sides; an empty list means "no change of source". A session under 60 seconds is not saved, so its entries go with it.
alter table public.timer_running add column if not exists sides jsonb not null default '[]'::jsonb;
alter table public.timer_sessions add column if not exists sides jsonb;
alter table public.timer_running drop constraint if exists timer_running_sides_is_list;
alter table public.timer_running add constraint timer_running_sides_is_list check (jsonb_typeof(sides) = 'array');
alter table public.timer_sessions drop constraint if exists timer_sessions_sides_is_list;
alter table public.timer_sessions add constraint timer_sessions_sides_is_list check (sides is null or jsonb_typeof(sides) = 'array');

-- 3. Row-level security: everyone sees only their own rows. The app can read the three tables (sessions, running, tags) and
--    delete its own finished sessions; everything else goes through the functions below.
alter table public.timer_sessions enable row level security;
alter table public.timer_running enable row level security;
alter table public.timer_tags enable row level security;

drop policy if exists timer_sessions_select_own on public.timer_sessions;
create policy timer_sessions_select_own on public.timer_sessions
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists timer_sessions_delete_own on public.timer_sessions;
create policy timer_sessions_delete_own on public.timer_sessions
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists timer_running_select_own on public.timer_running;
create policy timer_running_select_own on public.timer_running
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists timer_tags_select_own on public.timer_tags;
create policy timer_tags_select_own on public.timer_tags
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.timer_sessions from public, anon, authenticated;
revoke all on public.timer_running from public, anon, authenticated;
revoke all on public.timer_tags from public, anon, authenticated;
grant select, delete on public.timer_sessions to authenticated;
grant select on public.timer_running to authenticated;
grant select on public.timer_tags to authenticated;

-- 4. Helper: the next local midnight after a start time (the end of that local day).
create or replace function public.timer_cap_at(p_started timestamptz, p_tz text)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select (((p_started at time zone p_tz)::date + 1)::timestamp) at time zone p_tz
$$;

-- 5. Helper: one running row as JSON: the six fields of the session and, since Packet 10C1, the key tag: null for Freestyle (no tag), otherwise {id, name} of the tag of the session with the name it has now (also when the tag was archived or renamed during the session). Since Packet B1 also the key learn: null when the session has no learn label and no source, otherwise {what, via, kind} (what and kind are null for a source-only session).
create or replace function public.timer_row_json(r public.timer_running)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'started_at', r.started_at,
    'tz', r.tz,
    'status', r.status,
    'paused_at', r.paused_at,
    'paused_seconds', r.paused_seconds,
    'cap_at', public.timer_cap_at(r.started_at, r.tz),
    'tag', (select jsonb_build_object('id', t.id, 'name', t.name) from public.timer_tags t where t.id = r.tag_id and t.user_id = r.user_id),
    'learn', case when r.learn_what is null and r.learn_via is null then null else jsonb_build_object('what', r.learn_what, 'via', r.learn_via, 'kind', r.learn_kind) end,
    'sides', r.sides
  )
$$;

-- 6. timer_state(): the server time and the running session (or null). Read-only.
create or replace function public.timer_state()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  r public.timer_running;
begin
  select * into r from public.timer_running where user_id = (select auth.uid());
  return jsonb_build_object(
    'server_now', now(),
    'running', case when r.user_id is null then null else public.timer_row_json(r) end
  );
end
$$;

-- 7. timer_day_total(day): seconds saved on that local day. Read-only.
create or replace function public.timer_day_total(p_day date)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(active_seconds), 0)::integer
  from public.timer_sessions
  where user_id = (select auth.uid()) and day = p_day
$$;

-- 8. timer_start(tz, tag, learn_what, learn_via, learn_kind): begin a session now. Error ALREADY_RUNNING if one exists.
--    The second argument is the tag chosen before Start (Packet 10A); leave it out (or null) for Freestyle.
--    A tag that is not the person's own, or is archived: error TAG_NOT_FOUND.
--    The last three arguments are the learn label (Packet B1): the item or gate ('item:PY-13', 'gate:PYG-4'), the source path ('own') and the kind ('first', 'review', 'redo').
--    All three have a default, so a call with one or two arguments still works. A tag together with a learn label (what or source): error LEARN_WITH_TAG.
--    A bad shape, a kind with no item, or an item with no kind: error LEARN_BAD_LABEL (the same check as learn_relabel).
--    The rule of the kind (the item must be started, or done, ...) is learn_check_label in learn_schema.sql: LEARN_BAD_GATE, LEARN_NOT_STARTED, LEARN_ALREADY_DONE, LEARN_GATE_PASSED, LEARN_NOT_FINISHED.
--    It is asked only when there is a learn item, so a Start with no learn item (the one the app sends today) never needs learn_schema.sql: it works even before that file has been run.
--    The old versions with one argument and with two arguments are dropped: more than one version would make a short call ambiguous.
drop function if exists public.timer_start(text);
drop function if exists public.timer_start(text, uuid);
create or replace function public.timer_start(p_tz text, p_tag_id uuid default null, p_learn_what text default null, p_learn_via text default null, p_learn_kind text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.timer_running;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'BAD_TIMEZONE';
  end if;
  if p_tag_id is not null and (p_learn_what is not null or p_learn_via is not null) then
    raise exception 'LEARN_WITH_TAG';
  end if;
  if p_tag_id is not null and not exists (
    select 1 from public.timer_tags
    where id = p_tag_id and user_id = auth.uid() and archived_at is null
  ) then
    raise exception 'TAG_NOT_FOUND';
  end if;
  if (p_learn_what is null) <> (p_learn_kind is null)
     or (p_learn_what is not null and p_learn_what !~ '^(item:[A-Z]{2}-[0-9]{1,3}|gate:[A-Z]{2}G-[0-9]{1,2})$')
     or (p_learn_kind is not null and p_learn_kind not in ('first', 'review', 'redo'))
     or (p_learn_via is not null and (char_length(p_learn_via) > 80 or p_learn_via !~ '^[a-z0-9][a-z0-9.-]*(/[a-z0-9][a-z0-9.-]*)*$')) then
    raise exception 'LEARN_BAD_LABEL';
  end if;
  if p_learn_what is not null then
    perform public.learn_check_label(auth.uid(), p_learn_what, p_learn_kind);
  end if;
  insert into public.timer_running (user_id, tz, tag_id, learn_what, learn_via, learn_kind)
  values (auth.uid(), p_tz, p_tag_id, p_learn_what, p_learn_via, p_learn_kind)
  on conflict (user_id) do nothing
  returning * into r;
  if r.user_id is null then
    raise exception 'ALREADY_RUNNING';
  end if;
  return jsonb_build_object('server_now', now(), 'running', public.timer_row_json(r));
end
$$;

-- 9. timer_pause(): errors NOT_RUNNING (nothing running, or already paused) or DAY_ENDED (past local midnight: call timer_end).
create or replace function public.timer_pause()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.timer_running;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  select * into r from public.timer_running where user_id = auth.uid() for update;
  if r.user_id is null then
    raise exception 'NOT_RUNNING';
  end if;
  if now() >= public.timer_cap_at(r.started_at, r.tz) then
    raise exception 'DAY_ENDED';
  end if;
  if r.status <> 'running' then
    raise exception 'NOT_RUNNING';
  end if;
  update public.timer_running
    set status = 'paused', paused_at = now()
    where user_id = r.user_id
    returning * into r;
  return jsonb_build_object('server_now', now(), 'running', public.timer_row_json(r));
end
$$;

-- 10. timer_resume(): errors NOT_RUNNING (nothing to resume), NOT_PAUSED, or DAY_ENDED.
--     The pause that ends here is added to timer_running.pauses (Packet 09A).
create or replace function public.timer_resume()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.timer_running;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  select * into r from public.timer_running where user_id = auth.uid() for update;
  if r.user_id is null then
    raise exception 'NOT_RUNNING';
  end if;
  if now() >= public.timer_cap_at(r.started_at, r.tz) then
    raise exception 'DAY_ENDED';
  end if;
  if r.status <> 'paused' then
    raise exception 'NOT_PAUSED';
  end if;
  update public.timer_running
    set status = 'running',
        paused_seconds = r.paused_seconds + extract(epoch from (now() - r.paused_at)),
        pauses = r.pauses || jsonb_build_array(jsonb_build_object('from', r.paused_at, 'to', now())),
        paused_at = null
    where user_id = r.user_id
    returning * into r;
  return jsonb_build_object('server_now', now(), 'running', public.timer_row_json(r));
end
$$;

-- 10b. timer_switch_side(p_via): the running session changes the source it learns from (Packet C2). The new source goes into timer_running.sides with the server time and the active seconds at that moment; learn_via stays as it was.
--      Errors: NOT_RUNNING (nothing running, or paused: a change is only taken while the session runs), DAY_ENDED (past local midnight: call timer_end), SWITCH_NO_LEARN (the session has no learn label),
--      LEARN_BAD_LABEL (the path has a wrong shape: the same check as timer_start), SWITCH_SAME_SIDE (the session is on that source already) and SWITCH_LIMIT (100 changes in one session).
--      Answers like timer_resume: {server_now, running}.
create or replace function public.timer_switch_side(p_via text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.timer_running;
  v_side text;
  v_secs integer;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  select * into r from public.timer_running where user_id = auth.uid() for update;
  if r.user_id is null then
    raise exception 'NOT_RUNNING';
  end if;
  if now() >= public.timer_cap_at(r.started_at, r.tz) then
    raise exception 'DAY_ENDED';
  end if;
  if r.status <> 'running' then
    raise exception 'NOT_RUNNING';
  end if;
  if r.learn_what is null and r.learn_via is null then
    raise exception 'SWITCH_NO_LEARN';
  end if;
  if p_via is null or char_length(p_via) > 80 or p_via !~ '^[a-z0-9][a-z0-9.-]*(/[a-z0-9][a-z0-9.-]*)*$' then
    raise exception 'LEARN_BAD_LABEL';
  end if;
  v_side := coalesce(r.sides -> (jsonb_array_length(r.sides) - 1) ->> 'via', r.learn_via);
  if p_via is not distinct from v_side then
    raise exception 'SWITCH_SAME_SIDE';
  end if;
  if jsonb_array_length(r.sides) >= 100 then
    raise exception 'SWITCH_LIMIT';
  end if;
  v_secs := greatest(0, floor(extract(epoch from (now() - r.started_at)) - r.paused_seconds))::integer;
  update public.timer_running
    set sides = r.sides || jsonb_build_array(jsonb_build_object('at', now(), 'secs', v_secs, 'via', p_via))
    where user_id = r.user_id
    returning * into r;
  return jsonb_build_object('server_now', now(), 'running', public.timer_row_json(r));
end
$$;

-- 11. timer_end(): finish the session. Saves it if it counted 60 seconds or more; always clears the running row.
--     If local midnight has passed, the session is cut at midnight and 'capped' is true.
--     The pause log is saved with the session (pauses), and the time zone with it (tz). A pause that is still open
--     at the end is closed at the end moment (Packet 09A). The answer has no new key: the app reads the same keys as before.
--     Since Packet C2 the switch log of the running session is saved with it too (sides, see 2e).
--     The tag of the running session is saved with the session (tag_id, Packet 10A), also when the tag was archived while the session ran.
--     Since Packet B1 the learn label of the running session is saved with it too (learn_what, learn_via, learn_kind), and timer_end takes ONE optional argument,
--     p_finished: for a session of kind 'redo' it is saved as learn_finished (true = the person ended the run as Finished; false or left out = Stopped).
--     For any other kind (or none) learn_finished stays NULL and p_finished is ignored. The old version with no argument is dropped; a call with no argument still works.
drop function if exists public.timer_end();
create or replace function public.timer_end(p_finished boolean default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.timer_running;
  v_cap timestamptz;
  v_end timestamptz;
  v_ref timestamptz;
  v_active integer;
  v_capped boolean;
  v_pauses jsonb;
  s public.timer_sessions;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  select * into r from public.timer_running where user_id = auth.uid() for update;
  if r.user_id is null then
    raise exception 'NOT_RUNNING';
  end if;
  v_cap := public.timer_cap_at(r.started_at, r.tz);
  v_capped := now() >= v_cap;
  v_end := least(now(), v_cap);
  v_ref := case when r.status = 'paused' then least(r.paused_at, v_end) else v_end end;
  v_active := greatest(0, floor(extract(epoch from (v_ref - r.started_at)) - r.paused_seconds))::integer;
  v_pauses := r.pauses;
  if r.status = 'paused' and v_end > r.paused_at then
    v_pauses := v_pauses || jsonb_build_array(jsonb_build_object('from', r.paused_at, 'to', v_end));
  end if;
  delete from public.timer_running where user_id = r.user_id;
  if v_active >= 60 and v_end > r.started_at then
    insert into public.timer_sessions (user_id, day, started_at, ended_at, active_seconds, pauses, tz, tag_id, learn_what, learn_via, learn_kind, learn_finished, sides)
    values (r.user_id, (r.started_at at time zone r.tz)::date, r.started_at, v_end, v_active, v_pauses, r.tz, r.tag_id, r.learn_what, r.learn_via, r.learn_kind,
            case when r.learn_kind = 'redo' then coalesce(p_finished, false) else null end, r.sides)
    returning * into s;
    return jsonb_build_object(
      'server_now', now(),
      'saved', true,
      'capped', v_capped,
      'session', jsonb_build_object(
        'id', s.id, 'day', s.day, 'started_at', s.started_at,
        'ended_at', s.ended_at, 'active_seconds', s.active_seconds
      )
    );
  end if;
  return jsonb_build_object('server_now', now(), 'saved', false, 'capped', v_capped, 'session', null);
end
$$;

-- 11b. The tags of a person (Packet 10A). Four functions list, add, rename and archive the tags; a fifth one, timer_tag_use (Packet 10E), counts how much each tag was used. The app never writes the table itself.
--      The name is checked the same way in add and in rename: the spaces at both ends are cut, 1 to 20 characters, no control
--      character (tab, line break), and the name Freestyle (any capitals) is reserved. Otherwise: error BAD_TAG_NAME.
--      Add and rename take a lock per person, so two devices cannot make the 11th tag, or the same name twice, at the same moment.
--      Errors: BAD_TAG_NAME, TAG_NAME_TAKEN (a live tag has that name, whatever the capitals), TAG_LIMIT (10 live tags),
--      TAG_NOT_FOUND (not the person's own tag, or archived). The functions answer {"id": ..., "name": ...}.

-- timer_tag_list(): the live tags, oldest first: [{"id": ..., "name": ...}]. Read-only.
create or replace function public.timer_tag_list()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by created_at, id), '[]'::jsonb)
  from public.timer_tags
  where user_id = (select auth.uid()) and archived_at is null
$$;

-- timer_tag_use(): how much each live tag was used, so that the app can put the tags in the order of their use (Packet 10E, DECISIONS_TAGS.md section 4b, points 1 to 3).
-- One row for each live tag of the person, oldest first: [{"id": ..., "seconds": ...}]. Use = the sum of active_seconds of the SAVED sessions of that tag that ENDED in the last 30 days.
-- The running session is not counted (it is not saved yet), an archived tag is not listed, a tag with no use gives 0, and only the person's own tags and sessions count. Read-only; it runs with the rights of the caller.
create or replace function public.timer_tag_use()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'seconds', coalesce(u.seconds, 0)) order by t.created_at, t.id), '[]'::jsonb)
  from public.timer_tags t
  left join (
    select s.tag_id, sum(s.active_seconds) as seconds
    from public.timer_sessions s
    where s.user_id = (select auth.uid()) and s.tag_id is not null and s.ended_at >= now() - interval '30 days'
    group by s.tag_id
  ) u on u.tag_id = t.id
  where t.user_id = (select auth.uid()) and t.archived_at is null
$$;

-- timer_tag_add(name): a new tag. If an archived tag has that name, the NEWEST archived tag of that name comes back instead
-- (same id, so its old sessions rejoin it; it takes the spelling typed now).
create or replace function public.timer_tag_add(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  t public.timer_tags;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  v_name := btrim(coalesce(p_name, ''));
  if char_length(v_name) < 1 or char_length(v_name) > 20 or v_name ~ '[[:cntrl:]]' or lower(v_name) = 'freestyle' then
    raise exception 'BAD_TAG_NAME';
  end if;
  perform pg_advisory_xact_lock(hashtext('timer_tags:' || auth.uid()::text));
  if exists (select 1 from public.timer_tags where user_id = auth.uid() and archived_at is null and lower(name) = lower(v_name)) then
    raise exception 'TAG_NAME_TAKEN';
  end if;
  if (select count(*) from public.timer_tags where user_id = auth.uid() and archived_at is null) >= 10 then
    raise exception 'TAG_LIMIT';
  end if;
  select * into t from public.timer_tags
    where user_id = auth.uid() and archived_at is not null and lower(name) = lower(v_name)
    order by archived_at desc, id desc
    limit 1;
  if t.id is not null then
    update public.timer_tags set name = v_name, archived_at = null where id = t.id returning * into t;
  else
    insert into public.timer_tags (user_id, name) values (auth.uid(), v_name) returning * into t;
  end if;
  return jsonb_build_object('id', t.id, 'name', t.name);
end
$$;

-- timer_tag_rename(id, name): the tag gets a new name; old sessions show the new name too. A live tag only.
create or replace function public.timer_tag_rename(p_id uuid, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  t public.timer_tags;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  v_name := btrim(coalesce(p_name, ''));
  if char_length(v_name) < 1 or char_length(v_name) > 20 or v_name ~ '[[:cntrl:]]' or lower(v_name) = 'freestyle' then
    raise exception 'BAD_TAG_NAME';
  end if;
  perform pg_advisory_xact_lock(hashtext('timer_tags:' || auth.uid()::text));
  select * into t from public.timer_tags
    where id = p_id and user_id = auth.uid() and archived_at is null
    for update;
  if t.id is null then
    raise exception 'TAG_NOT_FOUND';
  end if;
  if exists (select 1 from public.timer_tags where user_id = auth.uid() and archived_at is null and lower(name) = lower(v_name) and id <> t.id) then
    raise exception 'TAG_NAME_TAKEN';
  end if;
  update public.timer_tags set name = v_name where id = t.id returning * into t;
  return jsonb_build_object('id', t.id, 'name', t.name);
end
$$;

-- timer_tag_archive(id): the tag leaves the list. It is never deleted: its sessions keep it, and adding the same name brings it back.
create or replace function public.timer_tag_archive(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.timer_tags;
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  update public.timer_tags set archived_at = now()
    where id = p_id and user_id = auth.uid() and archived_at is null
    returning * into t;
  if t.id is null then
    raise exception 'TAG_NOT_FOUND';
  end if;
  return jsonb_build_object('id', t.id, 'name', t.name);
end
$$;

-- 12. Who may call what: signed-in people only, never the anonymous role.
revoke all on function public.timer_cap_at(timestamptz, text) from public, anon;
revoke all on function public.timer_row_json(public.timer_running) from public, anon;
revoke all on function public.timer_state() from public, anon;
revoke all on function public.timer_day_total(date) from public, anon;
revoke all on function public.timer_start(text, uuid, text, text, text) from public, anon;
revoke all on function public.timer_pause() from public, anon;
revoke all on function public.timer_resume() from public, anon;
revoke all on function public.timer_switch_side(text) from public, anon;
revoke all on function public.timer_end(boolean) from public, anon;
grant execute on function public.timer_cap_at(timestamptz, text) to authenticated;
grant execute on function public.timer_row_json(public.timer_running) to authenticated;
grant execute on function public.timer_state() to authenticated;
grant execute on function public.timer_day_total(date) to authenticated;
grant execute on function public.timer_start(text, uuid, text, text, text) to authenticated;
grant execute on function public.timer_pause() to authenticated;
grant execute on function public.timer_resume() to authenticated;
grant execute on function public.timer_switch_side(text) to authenticated;
grant execute on function public.timer_end(boolean) to authenticated;
revoke all on function public.timer_tag_list() from public, anon;
revoke all on function public.timer_tag_add(text) from public, anon;
revoke all on function public.timer_tag_rename(uuid, text) from public, anon;
revoke all on function public.timer_tag_archive(uuid) from public, anon;
revoke all on function public.timer_tag_use() from public, anon;
grant execute on function public.timer_tag_list() to authenticated;
grant execute on function public.timer_tag_add(text) to authenticated;
grant execute on function public.timer_tag_rename(uuid, text) to authenticated;
grant execute on function public.timer_tag_archive(uuid) to authenticated;
grant execute on function public.timer_tag_use() to authenticated;

-- 13. Tell the API layer to read the new function list now (timer_start with the learn arguments, timer_end with its argument, and the tag functions).
notify pgrst, 'reload schema';
