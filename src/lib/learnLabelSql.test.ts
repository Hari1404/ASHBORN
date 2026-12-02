import { describe, expect, it } from "vitest"
import learnSql from "../../supabase/learn_schema.sql?raw"
import timerSql from "../../supabase/timer_schema.sql?raw"
import { FROZEN_GATE_TAGS, FROZEN_REGION_KEYS } from "../data/learn/frozenIds"
import { GATE_LABEL_SHAPE, ITEM_ID_SHAPE, LEARN_KINDS, REGION_KEY_SHAPE } from "./learnLabel"
import { SOURCE_PATH_MAX_LENGTH, SOURCE_PATH_SHAPE } from "./learnSources"

// The shapes of a learn label are written in the app (learnLabel.ts, learnSources.ts) and again in the database
// (supabase/timer_schema.sql and supabase/learn_schema.sql). These tests read the TEXT of the two SQL files (not a database) and
// say that the two sides agree (CONNECTIONS.md C66, C81). The files may have Windows line endings: no pattern here crosses a line.

// A shape of the app as the database writes it: no ^ and no $ at the ends, and a slash without a backslash.
const body = (shape: RegExp) => shape.source.slice(1, -1).replace(/\\\//g, "/")
const whole = (shape: RegExp) => shape.source.replace(/\\\//g, "/")

// How many times a text stands in a file. EVERY copy of a shape must be the same as the app's, so each test counts the copies:
// a copy that was changed (or removed) makes the count fall short. A packet that adds a new copy to the SQL changes the number here.
const copies = (sql: string, text: string) => sql.split(text).length - 1

describe("the shapes of a label: every copy in the SQL files is the same as the app's", () => {
  it("what: an item id or a gate tag (3 copies in timer_schema.sql: both tables and timer_start; 2 in learn_schema.sql)", () => {
    const what = `'^(item:${body(ITEM_ID_SHAPE)}|gate:${body(GATE_LABEL_SHAPE)})$'`
    expect(copies(timerSql, what)).toBe(3)
    expect(copies(learnSql, what)).toBe(2)
    // No other copy that starts the same way but differs.
    expect([...timerSql.matchAll(/'\^\(item:/g)]).toHaveLength(3)
    expect([...learnSql.matchAll(/'\^\(item:/g)]).toHaveLength(2)
  })

  it("the source path (4 copies in timer_schema.sql: both tables, timer_start and, since Packet C2, timer_switch_side; 1 in learn_schema.sql) and its length", () => {
    const path = `~ '${whole(SOURCE_PATH_SHAPE)}'`
    expect(copies(timerSql, path)).toBe(4)
    expect(copies(learnSql, path)).toBe(1)
    expect([...timerSql.matchAll(/~ '\^\[a-z0-9\]/g)]).toHaveLength(4)
    expect([...learnSql.matchAll(/~ '\^\[a-z0-9\]/g)]).toHaveLength(1)
    expect(timerSql).toContain(`char_length(learn_via) <= ${SOURCE_PATH_MAX_LENGTH}`)
  })

  it("the three kinds (3 copies in timer_schema.sql, 2 in learn_schema.sql)", () => {
    const kinds = `in (${LEARN_KINDS.map((kind) => `'${kind}'`).join(", ")})`
    expect(copies(timerSql, kinds)).toBe(3)
    expect(copies(learnSql, kinds)).toBe(2)
    expect([...timerSql.matchAll(/in \('first'/g)]).toHaveLength(3)
    expect([...learnSql.matchAll(/in \('first'/g)]).toHaveLength(2)
  })

  it("the table learn_gates checks a gate tag and a region key with the two shapes of the app", () => {
    expect(copies(learnSql, `gate_tag ~ '${whole(GATE_LABEL_SHAPE)}'`)).toBe(1)
    expect(copies(learnSql, `region_key ~ '${whole(REGION_KEY_SHAPE)}'`)).toBe(1)
  })
})

describe("the 36 rows of learn_gates and the frozen lists of the app", () => {
  // The rows of the one insert: ('PYG-1', 'python/A'), one per line.
  const start = learnSql.indexOf("insert into public.learn_gates")
  const end = learnSql.indexOf(";", start)
  const rows = [...learnSql.slice(start, end).matchAll(/\('([^']+)',\s*'([^']+)'\)/g)].map((m) => ({ tag: m[1], key: m[2] }))

  it("finds the insert and its 36 rows", () => {
    expect(start).toBeGreaterThan(0)
    expect(end).toBeGreaterThan(start)
    expect(rows).toHaveLength(36)
  })

  it("has the gate tags of FROZEN_GATE_TAGS and the region keys of FROZEN_REGION_KEYS, row by row, in the same order", () => {
    expect(rows.map((row) => row.tag)).toEqual([...FROZEN_GATE_TAGS])
    expect(rows.map((row) => row.key)).toEqual([...FROZEN_REGION_KEYS])
  })
})
