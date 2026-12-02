import { describe, expect, it } from "vitest"
import combinedSql from "../../supabase/timer_switch_and_undo.sql?raw"
import learnSql from "../../supabase/learn_schema.sql?raw"
import timerSql from "../../supabase/timer_schema.sql?raw"

// AB:TIMER.TESTS:START
// The ONE file that the owner pastes into the Supabase SQL Editor (supabase/timer_switch_and_undo.sql, Packets C1c and C2) is cut from the two schema files by tools/make_combined_sql.py (a script that is NOT in the repository: it uses /tmp paths and npm run lint would pick it up; it lives in the tools/ folder of the planner's checkpoint zips).
// A person who already ran the schema files of Packet B1 pastes it; a new database runs the two schema files. They must end in the same place, so every function, column and grant of the pasted file
// must be in the schema files WORD FOR WORD (CONNECTIONS.md C89 and C88). The real Postgres proof (old schemas + this file = the new schemas) is tools/pg/equiv.mjs; this test only guards the text, so a
// change of one file on its own is seen at once. The files may have Windows line endings: every text is compared with its white space squashed.
const squash = (text: string): string => text.replace(/\s+/g, " ").trim()
const timer = squash(timerSql)
const learn = squash(learnSql)
const both = timer + " " + learn

const FUNCTIONS = ["timer_row_json", "timer_switch_side", "timer_end", "learn_undo_start", "learn_relabel", "learn_time_use"]

function body(name: string): string {
  const match = new RegExp("create or replace function public\\." + name + "\\([\\s\\S]*?\\$\\$;").exec(combinedSql)
  if (match === null) throw new Error("the function " + name + " is not in supabase/timer_switch_and_undo.sql")
  return squash(match[0])
}

describe("the one SQL file of Packets C1c and C2 is the same as the two schema files", () => {
  it("makes exactly the six functions it says, in this order, and no other", () => {
    const names = [...combinedSql.matchAll(/create or replace function public\.([a-z_]+)\(/g)].map((m) => m[1])
    expect(names).toEqual(FUNCTIONS)
  })

  it("has every one of them in the schema files word for word (a function of the new schemas that was changed on its own makes this fail)", () => {
    for (const name of FUNCTIONS) {
      expect(both, name).toContain(body(name))
    }
    // The two NEW functions live in one file each: the switch in the timer file, the undo in the learn file.
    expect(timer).toContain(body("timer_switch_side"))
    expect(learn).toContain(body("learn_undo_start"))
  })

  it("has the column sides and its two checks, on both timer tables, as the timer file has them", () => {
    const lines = combinedSql.split(/\r?\n/).filter((line) => /^alter table public\.timer_(running|sessions) .*sides/.test(line))
    expect(lines).toHaveLength(6)
    for (const line of lines) expect(timer, line).toContain(squash(line))
  })

  it("drops the old timer_end() before it makes the new one, as the timer file does", () => {
    expect(combinedSql).toContain("drop function if exists public.timer_end();")
    expect(timerSql).toContain("drop function if exists public.timer_end();")
    expect(combinedSql.indexOf("drop function if exists public.timer_end();")).toBeLessThan(combinedSql.indexOf("create or replace function public.timer_end("))
  })

  it("gives the two new functions to signed-in people only, with the same lines as the schema files", () => {
    const lines = combinedSql.split(/\r?\n/).filter((line) => /^(revoke all|grant execute) on function public\.(timer_switch_side|learn_undo_start)\(text\)/.test(line))
    expect(lines).toHaveLength(4)
    for (const line of lines) {
      const file = line.includes("learn_undo_start") ? learn : timer
      expect(file, line).toContain(squash(line))
    }
    expect(combinedSql).toContain("notify pgrst, 'reload schema';")
  })
})
// AB:TIMER.TESTS:END
