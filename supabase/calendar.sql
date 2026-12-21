-- ASHBORN Calendar (DECISIONS_CALENDAR.md). Run ONCE in the Supabase SQL Editor AFTER timer_schema.sql, day_score.sql, oath_schema.sql and learn_schema.sql (safe to run again).
-- ONE read-only function: calendar_range(from, to) gives the facts of every day from "from" to "to" of the signed-in person in a single call.
-- It writes nothing, changes no table and no other function. The Calendar screen (Month and Year) reads it.
--
-- The reply is made of LAYERS, one key each, so that a new thing can be added later without touching the old ones (DECISIONS_CALENDAR.md section 8):
--   layers.study = one row per day that has saved sessions: { day, minutes, sessions }
--                  minutes is the SAME number as credited_minutes of timer_day_score (the same timer_session_score, added per saved day), rounded to the thousandth.
--   layers.oath  = one row per day that has an oath_days row: { day, water, sleep_half_hours, face, bathed }
--                  water is in steps of 200 ml, sleep_half_hours is the sleep of THAT day (null while not entered), face is a count.
--   layers.regions   = one row per learning region that was running on any day of the range: { region_key, started_day, gate_passed_day, gate_set_aside_day }. The days may lie before p_from (a region that began last month); a region still open has both end days null. The Track view draws them as lines and bars.
--   layers.oath_runs = one row per Oath run that touches the range: { started_day, ended_day } as LOCAL days (the run's own time zone), ended_day null while the run is open. The Track, Month and Year views show a day as kept (a run covers it) or broke (a run ended on it).
--   oath_settings = the saved numbers of the habit levels, or null while none were saved (the app then uses its own starting numbers).
-- A day that has nothing in a layer is simply not in that layer. The rows are in day order.
-- To add a layer later: add one more key to layers below (and one reader in calendarApi.ts, one object in calendarLayers.ts). The old keys stay as they are.
-- Errors: NOT_SIGNED_IN (nobody signed in), BAD_RANGE (a missing date, "to" before "from", or more than 400 days).
create or replace function public.calendar_range(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 399 then
    raise exception 'BAD_RANGE';
  end if;
  return jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'layers', jsonb_build_object(
      'study', coalesce((
        select jsonb_agg(jsonb_build_object('day', d.day, 'minutes', d.minutes, 'sessions', d.sessions) order by d.day)
        from (
          select t.day,
                 round(sum(sc.credited_seconds) / 60, 3) as minutes,
                 count(*)::integer as sessions
          from public.timer_sessions t
          cross join lateral public.timer_session_score(t.started_at, t.ended_at, t.active_seconds, t.pauses) as sc
          where t.user_id = v_uid and t.day between p_from and p_to
          group by t.day
        ) d
      ), '[]'::jsonb),
      'oath', coalesce((
        select jsonb_agg(jsonb_build_object('day', o.day, 'water', o.water, 'sleep_half_hours', o.sleep_half_hours, 'face', o.face, 'bathed', o.bathed) order by o.day)
        from public.oath_days o
        where o.user_id = v_uid and o.day between p_from and p_to
      ), '[]'::jsonb),
      'regions', coalesce((
        select jsonb_agg(jsonb_build_object('region_key', r.region_key, 'started_day', r.started_day, 'gate_passed_day', r.gate_passed_day, 'gate_set_aside_day', r.gate_set_aside_day) order by r.started_day, r.region_key)
        from public.learn_region_state r
        where r.user_id = v_uid and r.started_day <= p_to and coalesce(r.gate_passed_day, r.gate_set_aside_day, p_to) >= p_from
      ), '[]'::jsonb),
      'oath_runs', coalesce((
        select jsonb_agg(jsonb_build_object('started_day', (k.started_at at time zone k.tz)::date, 'ended_day', (k.ended_at at time zone k.tz)::date) order by k.started_at)
        from public.oath_runs k
        where k.user_id = v_uid and (k.started_at at time zone k.tz)::date <= p_to and (k.ended_at is null or (k.ended_at at time zone k.tz)::date >= p_from)
      ), '[]'::jsonb)
    ),
    'oath_settings', public.oath_settings_json(v_uid)
  );
end
$$;

-- Who may call it: signed-in people only, never the anonymous role.
revoke all on function public.calendar_range(date, date) from public, anon;
grant execute on function public.calendar_range(date, date) to authenticated;
