-- ASHBORN: look at the switch log after a test session (Packet C2). Run in the Supabase SQL Editor, signed in as the project owner (it shows every person's rows, so it is for you only).
-- Do a test first: start an item with a source, switch the source once or twice, end the session after more than a minute. Then run this.
-- What to see: your session first; "switches" is how many times you switched; "log" is the list: at = the server time of the switch, secs = the seconds of the session at that moment, via = the source you switched TO.
-- learn_via is the source the session STARTED with. The seconds on each source are the stretches between the marks (the app shows them as "Coursera 12:00 - Own 8:30").
select s.started_at, s.learn_what, s.learn_via as started_with, s.active_seconds, jsonb_array_length(coalesce(s.sides, '[]'::jsonb)) as switches, s.sides as log
from public.timer_sessions s
where s.learn_what is not null
order by s.ended_at desc
limit 5;
