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