-- ASHBORN Learn database (Packet B1, the old 12C). Run ONCE in the Supabase SQL Editor, AFTER timer_schema.sql (safe to run again).
-- What it holds: the FACTS of Learn per person: when an item was started and done, when a region was started, when its gate was passed or set aside.
-- Judgements (locked, open, late, red, green, minutes, windows) are NEVER saved: the app works them out from the facts, the content and the pace (DECISIONS_LEARN.md 12b).
-- The database does not know the content or the ORDER (Q21): the app enforces the order and the needs. The database checks shapes, ownership and a few rules that must never break:
--   * a gate pass is final: no function undoes it and a trigger refuses any change of it (Hari, 29 Nov 2026);
--   * a Start can be undone (learn_undo_start, Packet C1c) only while NO time is logged on the item: it is the one place where a learn row is deleted;
--   * Done of an item cannot be undone after its gate was passed, nor after the gate was set aside or any work was logged on the gate;
--   * a timer session can carry a learn label only if its item or gate is in the right state (learn_check_label): 'first' needs a started item that is not done
--     (a started region whose gate is not passed, for a gate); 'review' and 'redo' need a done item (a passed gate). A source-only session (a source, no item) is always fine.
-- Dates: every fact has the exact server time (now()) and the LOCAL DAY in the time zone the app sends (like timer_sessions.day). The clock of the phone is never used.
-- Ids are frozen (Q22): item ids like PY-13 (shape only: the content is in the app), and the 36 gates below (add-only: a later version of this file may ADD rows, never change or remove one).
-- Every write goes through a function below and answers the whole state (learn_state). The app never writes a table itself.
-- Errors are raised by name (the name is the whole message): LEARN_BAD_ITEM, LEARN_BAD_GATE, LEARN_BAD_REGION, LEARN_BAD_TZ, LEARN_BAD_LABEL, LEARN_NOT_STARTED, LEARN_ALREADY_DONE,
--   LEARN_NOT_FINISHED, LEARN_GATE_PASSED, LEARN_GATE_STARTED, LEARN_SESSION_NOT_FOUND, and since Packet C1c LEARN_HAS_TIME.

-- 1. The gates: the frozen map between a gate TAG (what a session stores: 'gate:PYG-4') and the REGION KEY (what the region row is keyed by: 'python/D').
--    Made from gate_ids.json of the Track 1 planner (checked against FROZEN_GATE_TAGS and FROZEN_REGION_KEYS in src/data/learn/frozenIds.ts). Everyone signed in may read it; nobody can write it from the app.
create table if not exists public.learn_gates (
  gate_tag text primary key,
  region_key text not null unique,
  constraint learn_gates_tag_shape check (gate_tag ~ '^[A-Z]{2}G-[0-9]{1,2}$'),
  constraint learn_gates_region_shape check (region_key ~ '^[a-z]{2,12}/[A-Z0-9-]{1,6}$')
);

insert into public.learn_gates (gate_tag, region_key) values
  ('PYG-1', 'python/A'),
  ('PYG-2', 'python/B'),
  ('PYG-3', 'python/C'),
  ('PYG-4', 'python/D'),
  ('PYG-5', 'python/E'),
  ('PYG-6', 'python/F'),
  ('PYG-7', 'python/G'),
  ('PYG-8', 'python/H'),
  ('PYG-9', 'python/I'),
  ('PYG-10', 'python/J'),
  ('PYG-11', 'python/K'),
  ('NPG-1', 'numpy/NP-A'),
  ('NPG-2', 'numpy/NP-B'),
  ('NPG-3', 'numpy/NP-C'),
  ('NPG-4', 'numpy/NP-D'),
  ('NPG-5', 'numpy/NP-E'),
  ('NPG-6', 'numpy/NP-F'),
  ('PDG-1', 'pandas/PD-F'),
  ('PDG-2', 'pandas/PD-G'),
  ('PDG-3', 'pandas/PD-H'),
  ('PDG-4', 'pandas/PD-I'),
  ('PDG-5', 'pandas/PD-J'),
  ('PDG-6', 'pandas/PD-K'),
  ('TMG-1', 'terminal/TA'),
  ('TMG-2', 'terminal/TB'),
  ('GTG-1', 'git/A'),
  ('GTG-2', 'git/B'),
  ('GTG-3', 'git/C'),
  ('GTG-4', 'git/D'),
  ('LAG-1', 'la/A'),
  ('LAG-2', 'la/B'),
  ('LAG-3', 'la/C'),
  ('PBG-1', 'prob/A'),
  ('PBG-2', 'prob/B'),
  ('PBG-3', 'prob/C'),
  ('PBG-4', 'prob/D')
on conflict (gate_tag) do nothing;

-- 2. The items a person started (one row per item; the first Start stands; Done sets done_at, undo clears it; the ONE exception is learn_undo_start (Packet C1c, section 9b), which takes a mistaken Start back and deletes the row, only while no time is logged on the item).
--    region_key is sent by the app at Start (the database does not know the content); it must be one of the 36 regions above.
create table if not exists public.learn_item_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null,
  region_key text not null references public.learn_gates (region_key),
  started_at timestamptz not null,
  started_day date not null,
  done_at timestamptz,
  done_day date,
  primary key (user_id, item_id),
  constraint learn_item_state_item_shape check (item_id ~ '^[A-Z]{2}-[0-9]{1,3}$'),
  constraint learn_item_state_done_pair check ((done_at is null) = (done_day is null)),
  constraint learn_item_state_done_after_start check (done_at is null or done_at >= started_at)
);

-- 3. The regions a person started, and their gates (one row per region; one gate per region).
--    A gate is "started" when its region row exists (the app decides whether it is open, Q21).
--    gate_passed_at is written ONCE and never cleared or changed (trigger below). gate_set_aside_at is written by "Set this gate aside" and cleared by Resume;
--    a passed gate has no set-aside date. Set aside opens the next region of the subject in the app, it leaves the gate unpassed.
create table if not exists public.learn_region_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  region_key text not null references public.learn_gates (region_key),
  started_at timestamptz not null,
  started_day date not null,
  gate_passed_at timestamptz,
  gate_passed_day date,
  gate_set_aside_at timestamptz,
  gate_set_aside_day date,
  primary key (user_id, region_key),
  constraint learn_region_state_passed_pair check ((gate_passed_at is null) = (gate_passed_day is null)),
  constraint learn_region_state_aside_pair check ((gate_set_aside_at is null) = (gate_set_aside_day is null)),
  constraint learn_region_state_passed_or_aside check (gate_passed_at is null or gate_set_aside_at is null)
);

-- 3b. A gate pass is final: once gate_passed_at is set, nothing may change it, and a passed gate cannot be set aside.
--     (Only UPDATE is guarded: deleting a person's account still cascades.)
create or replace function public.learn_region_state_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.gate_passed_at is not null then
    if new.gate_passed_at is distinct from old.gate_passed_at
       or new.gate_passed_day is distinct from old.gate_passed_day
       or new.gate_set_aside_at is not null then
      raise exception 'LEARN_GATE_PASSED';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists learn_region_state_guard on public.learn_region_state;
create trigger learn_region_state_guard before update on public.learn_region_state
  for each row execute function public.learn_region_state_guard();

-- 4. Row-level security: a person reads only their own rows; nobody writes a table directly (the functions below do it).
alter table public.learn_gates enable row level security;
alter table public.learn_item_state enable row level security;
alter table public.learn_region_state enable row level security;

drop policy if exists learn_gates_select_all on public.learn_gates;
create policy learn_gates_select_all on public.learn_gates for select to authenticated using (true);
drop policy if exists learn_item_state_select_own on public.learn_item_state;
create policy learn_item_state_select_own on public.learn_item_state for select to authenticated using (user_id = auth.uid());
drop policy if exists learn_region_state_select_own on public.learn_region_state;
create policy learn_region_state_select_own on public.learn_region_state for select to authenticated using (user_id = auth.uid());

revoke all on public.learn_gates from public, anon, authenticated;
revoke all on public.learn_item_state from public, anon, authenticated;
revoke all on public.learn_region_state from public, anon, authenticated;
grant select on public.learn_gates to authenticated;
grant select on public.learn_item_state to authenticated;
grant select on public.learn_region_state to authenticated;

-- 5. Helpers (nobody signed in can call them; the functions below do).
-- 5a. learn_local_day(p_tz): the LOCAL day now in the person's time zone; raises LEARN_BAD_TZ for a zone that does not exist.
create or replace function public.learn_local_day(p_tz text)
returns date
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'LEARN_BAD_TZ';
  end if;
  return (now() at time zone p_tz)::date;
end;
$$;

-- 5b. learn_state_json(p_user): all the facts of one person, and the server time.
create or replace function public.learn_state_json(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'server_now', now(),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.item_id, 'region', i.region_key,
        'started_at', i.started_at, 'started_day', i.started_day,
        'done_at', i.done_at, 'done_day', i.done_day
      ) order by i.started_at, i.item_id)
      from public.learn_item_state i where i.user_id = p_user
    ), '[]'::jsonb),
    'regions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'key', r.region_key, 'gate', g.gate_tag,
        'started_at', r.started_at, 'started_day', r.started_day,
        'gate_passed_at', r.gate_passed_at, 'gate_passed_day', r.gate_passed_day,
        'gate_set_aside_at', r.gate_set_aside_at, 'gate_set_aside_day', r.gate_set_aside_day
      ) order by r.started_at, r.region_key)
      from public.learn_region_state r join public.learn_gates g on g.region_key = r.region_key
      where r.user_id = p_user
    ), '[]'::jsonb)
  );
$$;

-- 5c. learn_check_label(p_user, p_what, p_kind): the rule of a learn label by kind (timer_start calls it before a session starts).
--     A label with no item (source only) is always fine. Otherwise:
--       first  = the item is started and not done (LEARN_NOT_STARTED, LEARN_ALREADY_DONE); a gate: its region is started and the gate not passed (LEARN_NOT_STARTED, LEARN_GATE_PASSED)
--       review, redo = the item is done (a gate: passed), else LEARN_NOT_FINISHED
--     A gate that is set aside is not passed, so 'first' stays allowed on it.
create or replace function public.learn_check_label(p_user uuid, p_what text, p_kind text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_found boolean;
  v_done timestamptz;
  v_region text;
begin
  if p_what is null then
    return;
  end if;
  if p_kind is null or p_kind not in ('first', 'review', 'redo')
     or p_what !~ '^(item:[A-Z]{2}-[0-9]{1,3}|gate:[A-Z]{2}G-[0-9]{1,2})$' then
    raise exception 'LEARN_BAD_LABEL';
  end if;

  if p_what like 'item:%' then
    select true, i.done_at into v_found, v_done
      from public.learn_item_state i where i.user_id = p_user and i.item_id = substr(p_what, 6);
    if p_kind = 'first' then
      if v_found is null then raise exception 'LEARN_NOT_STARTED'; end if;
      if v_done is not null then raise exception 'LEARN_ALREADY_DONE'; end if;
    else
      if v_found is null or v_done is null then raise exception 'LEARN_NOT_FINISHED'; end if;
    end if;
  else
    select g.region_key into v_region from public.learn_gates g where g.gate_tag = substr(p_what, 6);
    if v_region is null then raise exception 'LEARN_BAD_GATE'; end if;
    select true, r.gate_passed_at into v_found, v_done
      from public.learn_region_state r where r.user_id = p_user and r.region_key = v_region;
    if p_kind = 'first' then
      if v_found is null then raise exception 'LEARN_NOT_STARTED'; end if;
      if v_done is not null then raise exception 'LEARN_GATE_PASSED'; end if;
    else
      if v_found is null or v_done is null then raise exception 'LEARN_NOT_FINISHED'; end if;
    end if;
  end if;
end;
$$;

-- 6. learn_state(): all the facts of the person, and the server time. Read-only. It runs with the rights of the owner (it uses the helpers),
--    but every row it reads is filtered by the caller's own id. Answers {server_now, items: [...], regions: [...]}.
create or replace function public.learn_state()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.learn_state_json(auth.uid());
$$;

-- 7. learn_start(p_item, p_region, p_tz): Start an item. Starts its region too if the region has no row yet. The first time stands (two devices make one start).
create or replace function public.learn_start(p_item text, p_region text, p_tz text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date;
  v_has_region text;
begin
  if p_item is null or p_item !~ '^[A-Z]{2}-[0-9]{1,3}$' then
    raise exception 'LEARN_BAD_ITEM';
  end if;
  if p_region is null or not exists (select 1 from public.learn_gates g where g.region_key = p_region) then
    raise exception 'LEARN_BAD_REGION';
  end if;
  v_day := public.learn_local_day(p_tz);
  select i.region_key into v_has_region from public.learn_item_state i where i.user_id = auth.uid() and i.item_id = p_item;
  if v_has_region is not null and v_has_region <> p_region then
    raise exception 'LEARN_BAD_REGION';
  end if;
  insert into public.learn_region_state (user_id, region_key, started_at, started_day)
    values (auth.uid(), p_region, now(), v_day)
    on conflict (user_id, region_key) do nothing;
  insert into public.learn_item_state (user_id, item_id, region_key, started_at, started_day)
    values (auth.uid(), p_item, p_region, now(), v_day)
    on conflict (user_id, item_id) do nothing;
  return public.learn_state_json(auth.uid());
end;
$$;

-- 8. learn_done(p_item, p_tz): Done. The item must have been started (LEARN_NOT_STARTED). The first Done stands: a second call changes nothing.
create or replace function public.learn_done(p_item text, p_tz text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date;
begin
  if p_item is null or p_item !~ '^[A-Z]{2}-[0-9]{1,3}$' then
    raise exception 'LEARN_BAD_ITEM';
  end if;
  v_day := public.learn_local_day(p_tz);
  update public.learn_item_state set done_at = now(), done_day = v_day
    where user_id = auth.uid() and item_id = p_item and done_at is null;
  if not found and not exists (select 1 from public.learn_item_state i where i.user_id = auth.uid() and i.item_id = p_item) then
    raise exception 'LEARN_NOT_STARTED';
  end if;
  return public.learn_state_json(auth.uid());
end;
$$;

-- 9. learn_undo_done(p_item): undo Done (back to started; the time stays, no row is deleted). Nothing to undo = no error, nothing changes.
--    Refused with LEARN_GATE_PASSED once the gate of its region is passed (a pass is final), and with LEARN_GATE_STARTED once the gate was set aside
--    or any work was logged on it (a saved session or the running one with the label of that gate): a gate with work on it cannot go back to locked.
create or replace function public.learn_undo_done(p_item text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_region text;
  v_done timestamptz;
  v_tag text;
begin
  if p_item is null or p_item !~ '^[A-Z]{2}-[0-9]{1,3}$' then
    raise exception 'LEARN_BAD_ITEM';
  end if;
  select i.region_key, i.done_at into v_region, v_done
    from public.learn_item_state i where i.user_id = auth.uid() and i.item_id = p_item;
  if v_region is null then
    raise exception 'LEARN_NOT_STARTED';
  end if;
  if v_done is null then
    return public.learn_state_json(auth.uid());
  end if;
  if exists (select 1 from public.learn_region_state r where r.user_id = auth.uid() and r.region_key = v_region and r.gate_passed_at is not null) then
    raise exception 'LEARN_GATE_PASSED';
  end if;
  select g.gate_tag into v_tag from public.learn_gates g where g.region_key = v_region;
  if exists (select 1 from public.learn_region_state r where r.user_id = auth.uid() and r.region_key = v_region and r.gate_set_aside_at is not null)
     or exists (select 1 from public.timer_sessions s where s.user_id = auth.uid() and s.learn_what = 'gate:' || v_tag)
     or exists (select 1 from public.timer_running t where t.user_id = auth.uid() and t.learn_what = 'gate:' || v_tag) then
    raise exception 'LEARN_GATE_STARTED';
  end if;
  update public.learn_item_state set done_at = null, done_day = null where user_id = auth.uid() and item_id = p_item;
  return public.learn_state_json(auth.uid());
end;
$$;

-- 9b. learn_undo_start(p_item): undo a Start that was a mistake (Packet C1c; DECISIONS_LEARN.md, "Undo a Start"). The item goes back to not started. This is the ONE place where a learn row is deleted.
--     Allowed only while NO time is logged on the item: no saved session and no running session carries the label item:<id> (LEARN_HAS_TIME otherwise), so a time total never points at an item that was not started.
--     A done item: LEARN_ALREADY_DONE (undo Done first). An item that is not started: nothing to undo, no error, nothing changes.
--     The region goes back to not started too, but only when this was the only started item of the region and its gate was never touched (not passed, not set aside, and no saved or running session with the label of the gate);
--     otherwise the region row stays, so a gate pass (final) and the lateness of a region that has work are never touched. Answers the whole state, like the other writes.
create or replace function public.learn_undo_start(p_item text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_region text;
  v_done timestamptz;
  v_tag text;
begin
  if p_item is null or p_item !~ '^[A-Z]{2}-[0-9]{1,3}$' then
    raise exception 'LEARN_BAD_ITEM';
  end if;
  select i.region_key, i.done_at into v_region, v_done
    from public.learn_item_state i where i.user_id = auth.uid() and i.item_id = p_item for update;
  if v_region is null then
    return public.learn_state_json(auth.uid());
  end if;
  if v_done is not null then
    raise exception 'LEARN_ALREADY_DONE';
  end if;
  if exists (select 1 from public.timer_sessions s where s.user_id = auth.uid() and s.learn_what = 'item:' || p_item)
     or exists (select 1 from public.timer_running t where t.user_id = auth.uid() and t.learn_what = 'item:' || p_item) then
    raise exception 'LEARN_HAS_TIME';
  end if;
  delete from public.learn_item_state where user_id = auth.uid() and item_id = p_item;
  select g.gate_tag into v_tag from public.learn_gates g where g.region_key = v_region;
  if not exists (select 1 from public.learn_item_state i where i.user_id = auth.uid() and i.region_key = v_region)
     and not exists (select 1 from public.timer_sessions s where s.user_id = auth.uid() and s.learn_what = 'gate:' || v_tag)
     and not exists (select 1 from public.timer_running t where t.user_id = auth.uid() and t.learn_what = 'gate:' || v_tag) then
    delete from public.learn_region_state r
      where r.user_id = auth.uid() and r.region_key = v_region and r.gate_passed_at is null and r.gate_set_aside_at is null;
  end if;
  return public.learn_state_json(auth.uid());
end;
$$;

-- 10. learn_gate_pass(p_gate, p_tz): pass a gate (the person's own tap, no score). Needs the gate to be started (its region row exists). FINAL: the first pass stands,
--     there is no function that undoes it. A set-aside date is cleared by the pass.
create or replace function public.learn_gate_pass(p_gate text, p_tz text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_region text;
  v_day date;
begin
  select g.region_key into v_region from public.learn_gates g where g.gate_tag = p_gate;
  if v_region is null then
    raise exception 'LEARN_BAD_GATE';
  end if;
  v_day := public.learn_local_day(p_tz);
  update public.learn_region_state
    set gate_passed_at = now(), gate_passed_day = v_day, gate_set_aside_at = null, gate_set_aside_day = null
    where user_id = auth.uid() and region_key = v_region and gate_passed_at is null;
  if not found and not exists (select 1 from public.learn_region_state r where r.user_id = auth.uid() and r.region_key = v_region) then
    raise exception 'LEARN_NOT_STARTED';
  end if;
  return public.learn_state_json(auth.uid());
end;
$$;

-- 11. learn_gate_set_aside(p_gate, p_tz): "Set this gate aside". The gate stays unpassed (the region is not green); the app opens the next region of the subject.
--     Needs the gate started (LEARN_NOT_STARTED); a passed gate cannot be set aside (LEARN_GATE_PASSED). The first set-aside date stands. It is not an undo.
create or replace function public.learn_gate_set_aside(p_gate text, p_tz text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_region text;
  v_passed timestamptz;
  v_found boolean;
  v_day date;
begin
  select g.region_key into v_region from public.learn_gates g where g.gate_tag = p_gate;
  if v_region is null then
    raise exception 'LEARN_BAD_GATE';
  end if;
  v_day := public.learn_local_day(p_tz);
  select true, r.gate_passed_at into v_found, v_passed
    from public.learn_region_state r where r.user_id = auth.uid() and r.region_key = v_region;
  if v_found is null then raise exception 'LEARN_NOT_STARTED'; end if;
  if v_passed is not null then raise exception 'LEARN_GATE_PASSED'; end if;
  update public.learn_region_state set gate_set_aside_at = now(), gate_set_aside_day = v_day
    where user_id = auth.uid() and region_key = v_region and gate_set_aside_at is null;
  return public.learn_state_json(auth.uid());
end;
$$;

-- 12. learn_gate_resume(p_gate): come back to a gate that was set aside (clears the set-aside date). Not set aside = nothing changes.
create or replace function public.learn_gate_resume(p_gate text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_region text;
  v_passed timestamptz;
  v_found boolean;
begin
  select g.region_key into v_region from public.learn_gates g where g.gate_tag = p_gate;
  if v_region is null then
    raise exception 'LEARN_BAD_GATE';
  end if;
  select true, r.gate_passed_at into v_found, v_passed
    from public.learn_region_state r where r.user_id = auth.uid() and r.region_key = v_region;
  if v_found is null then raise exception 'LEARN_NOT_STARTED'; end if;
  if v_passed is not null then raise exception 'LEARN_GATE_PASSED'; end if;
  update public.learn_region_state set gate_set_aside_at = null, gate_set_aside_day = null
    where user_id = auth.uid() and region_key = v_region and gate_set_aside_at is not null;
  return public.learn_state_json(auth.uid());
end;
$$;

-- 13. learn_relabel(p_session, p_what, p_via, p_kind, p_finished): set, change or clear the learn label of a SAVED session (Q30). The running session stays locked.
--     * Own sessions only (LEARN_SESSION_NOT_FOUND). Shapes as in the checks of timer_sessions (LEARN_BAD_LABEL); an item needs a kind, no item means no kind.
--     * A learn label replaces the timer tag of that session (one label per session); clearing the learn label leaves the tag alone.
--     * learn_finished is kept only for kind 'redo' (otherwise it becomes NULL).
--     * Since Packet C2: when the source (via) changes, the switch log of the session (sides) is emptied, because the whole session now belongs to the new source. The same source keeps the log.
--     * The day of the session must fit the kind: 'first' = on or after the day the item (region) was started and not after the day it was done (passed):
--       LEARN_NOT_STARTED, LEARN_ALREADY_DONE, LEARN_GATE_PASSED; 'review' and 'redo' = on or after the day it was done (passed): LEARN_NOT_FINISHED.
--     Answers {id, what, via, kind, finished}.
create or replace function public.learn_relabel(p_session uuid, p_what text, p_via text, p_kind text, p_finished boolean default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.timer_sessions%rowtype;
  v_finished boolean;
  v_region text;
  v_started date;
  v_done date;
  v_found boolean;
begin
  select * into s from public.timer_sessions where id = p_session and user_id = auth.uid() for update;
  if not found then
    raise exception 'LEARN_SESSION_NOT_FOUND';
  end if;
  if (p_what is null) <> (p_kind is null)
     or (p_what is not null and p_what !~ '^(item:[A-Z]{2}-[0-9]{1,3}|gate:[A-Z]{2}G-[0-9]{1,2})$')
     or (p_kind is not null and p_kind not in ('first', 'review', 'redo'))
     or (p_via is not null and (char_length(p_via) > 80 or p_via !~ '^[a-z0-9][a-z0-9.-]*(/[a-z0-9][a-z0-9.-]*)*$')) then
    raise exception 'LEARN_BAD_LABEL';
  end if;

  if p_what is not null then
    if p_what like 'item:%' then
      select true, i.started_day, i.done_day into v_found, v_started, v_done
        from public.learn_item_state i where i.user_id = auth.uid() and i.item_id = substr(p_what, 6);
    else
      select g.region_key into v_region from public.learn_gates g where g.gate_tag = substr(p_what, 6);
      if v_region is null then raise exception 'LEARN_BAD_GATE'; end if;
      select true, r.started_day, r.gate_passed_day into v_found, v_started, v_done
        from public.learn_region_state r where r.user_id = auth.uid() and r.region_key = v_region;
    end if;
    if p_kind = 'first' then
      if v_found is null or s.day < v_started then raise exception 'LEARN_NOT_STARTED'; end if;
      if v_done is not null and s.day > v_done then
        if p_what like 'item:%' then
          raise exception 'LEARN_ALREADY_DONE';
        end if;
        raise exception 'LEARN_GATE_PASSED';
      end if;
    else
      if v_found is null or v_done is null or s.day < v_done then raise exception 'LEARN_NOT_FINISHED'; end if;
    end if;
  end if;

  v_finished := case when p_kind = 'redo' then p_finished else null end;
  update public.timer_sessions
    set learn_what = p_what, learn_via = p_via, learn_kind = p_kind, learn_finished = v_finished,
        tag_id = case when p_what is not null or p_via is not null then null else tag_id end,
        sides = case when p_via is distinct from s.learn_via and s.sides is not null then '[]'::jsonb else s.sides end
    where id = p_session and user_id = auth.uid();
  return jsonb_build_object('id', p_session, 'what', p_what, 'via', p_via, 'kind', p_kind, 'finished', v_finished);
end;
$$;

-- 14. learn_time_use(): read-only. The saved learn sessions of the person added up per (what, via, kind): first pass, review and redo stay apart,
--     a source-only session is a row with what = null. Every row: {what, via, kind, seconds, sessions, first_day, last_day, finished_runs, best_finished_seconds, last_finished_seconds}.
--     The last three are for kind 'redo' only (a run counts when the person ended it as Finished); they are null otherwise. Worked out each time, nothing is saved.
--     Since Packet C2 a session that changed its source while it ran (timer_sessions.sides) is split: each stretch between two marks counts for the source it was on, so the seconds of the rows still add up
--     to the seconds of the sessions. A session with no change gives exactly one stretch, as before. The whole run of a redo (best and last finished seconds, finished runs) counts for the source it STARTED with.
create or replace function public.learn_time_use()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'what', t.what, 'via', t.via, 'kind', t.kind,
      'seconds', t.seconds, 'sessions', t.sessions,
      'first_day', t.first_day, 'last_day', t.last_day,
      'finished_runs', t.finished_runs,
      'best_finished_seconds', t.best_finished_seconds,
      'last_finished_seconds', t.last_finished_seconds
    ) order by t.what nulls first, t.via nulls first, t.kind nulls first), '[]'::jsonb)
  from (
    select s.learn_what as what, p.via as via, s.learn_kind as kind,
           sum(p.seconds)::bigint as seconds,
           count(distinct s.id)::bigint as sessions,
           min(s.day) as first_day, max(s.day) as last_day,
           case when s.learn_kind = 'redo' then count(*) filter (where s.learn_finished and p.first_piece)::bigint end as finished_runs,
           case when s.learn_kind = 'redo' then min(s.active_seconds) filter (where s.learn_finished and p.first_piece) end as best_finished_seconds,
           case when s.learn_kind = 'redo' then (array_agg(s.active_seconds order by s.ended_at desc) filter (where s.learn_finished and p.first_piece))[1] end as last_finished_seconds
    from public.timer_sessions s
    cross join lateral (
      select m.via,
             greatest(0, least(coalesce(lead(m.secs) over (order by m.pos), s.active_seconds), s.active_seconds) - least(m.secs, s.active_seconds)) as seconds,
             m.pos = 0 as first_piece
      from (
        select 0 as pos, s.learn_via as via, 0 as secs
        union all
        select e.pos::integer, e.entry ->> 'via', (e.entry ->> 'secs')::integer
        from jsonb_array_elements(coalesce(s.sides, '[]'::jsonb)) with ordinality as e(entry, pos)
      ) m
    ) p
    where s.user_id = auth.uid() and (s.learn_what is not null or s.learn_via is not null) and (p.seconds > 0 or p.first_piece)
    group by s.learn_what, p.via, s.learn_kind
  ) t;
$$;

-- 15. Who may call what: signed-in people call the ten functions; nobody else; the helpers only by the functions themselves.
revoke all on function public.learn_state() from public, anon;
revoke all on function public.learn_start(text, text, text) from public, anon;
revoke all on function public.learn_done(text, text) from public, anon;
revoke all on function public.learn_undo_done(text) from public, anon;
revoke all on function public.learn_undo_start(text) from public, anon;
revoke all on function public.learn_gate_pass(text, text) from public, anon;
revoke all on function public.learn_gate_set_aside(text, text) from public, anon;
revoke all on function public.learn_gate_resume(text) from public, anon;
revoke all on function public.learn_relabel(uuid, text, text, text, boolean) from public, anon;
revoke all on function public.learn_time_use() from public, anon;
revoke all on function public.learn_local_day(text) from public, anon, authenticated;
revoke all on function public.learn_state_json(uuid) from public, anon, authenticated;
revoke all on function public.learn_check_label(uuid, text, text) from public, anon, authenticated;
revoke all on function public.learn_region_state_guard() from public, anon, authenticated;

grant execute on function public.learn_state() to authenticated;
grant execute on function public.learn_start(text, text, text) to authenticated;
grant execute on function public.learn_done(text, text) to authenticated;
grant execute on function public.learn_undo_done(text) to authenticated;
grant execute on function public.learn_undo_start(text) to authenticated;
grant execute on function public.learn_gate_pass(text, text) to authenticated;
grant execute on function public.learn_gate_set_aside(text, text) to authenticated;
grant execute on function public.learn_gate_resume(text) to authenticated;
grant execute on function public.learn_relabel(uuid, text, text, text, boolean) to authenticated;
grant execute on function public.learn_time_use() to authenticated;

-- 16. Tell the API layer to read the new tables and functions.
notify pgrst, 'reload schema';
