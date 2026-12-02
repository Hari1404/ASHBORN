-- ASHBORN: the switch log of a running session, and Undo a Start (Packets C1c and C2).
-- Run ONCE in the Supabase SQL Editor, on the database that already has timer_schema.sql and learn_schema.sql of Packet B1 (safe to run again: nothing is lost, nothing is run twice).
-- It holds, in this order:
--   1. the column sides (the switch log) in timer_running and timer_sessions;
--   2. timer_row_json (the running row now carries sides), timer_switch_side (new), timer_end (saves sides);
--   3. learn_undo_start (new), learn_relabel (clears the switch log when the source changes), learn_time_use (splits a session per source);
--   4. who may call the two new functions, and the reload of the API layer.
-- timer_schema.sql and learn_schema.sql hold the same text, so a new database that runs those two files instead ends in the same place (a test of the repo proves it).
-- The text below is cut from the two schema files, and a test of the repo (src/lib/switchSql.test.ts) checks that every function here is in them word for word.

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

-- timer_end(p_finished): the same as before, and it saves sides (Packet C2).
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

-- Who may call the two new functions: signed-in people only.
revoke all on function public.timer_switch_side(text) from public, anon;
revoke all on function public.learn_undo_start(text) from public, anon;
grant execute on function public.timer_switch_side(text) to authenticated;
grant execute on function public.learn_undo_start(text) to authenticated;

-- Tell the API layer to read the new functions now.
notify pgrst, 'reload schema';
