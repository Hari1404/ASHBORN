import { describe, expect, it } from "vitest"
import learnSql from "../../supabase/learn_schema.sql?raw"
import { SUBJECT_COLOURS } from "../data/learn/subjectColours"
import { TIER1_SUBJECTS } from "../data/learn/tier1"
import { DAY_LEARN_NEUTRAL, DAY_LEARN_NO_SUBJECT, DAY_LEARN_SLIVER_MINUTES, dayLearnOf, sessionSplit, splitBlend } from "./dayLearn"
import { sourceBlend } from "./learnCard"
import { gateRegionKey } from "./learnLabel"
import { buildLearnIndex, LEARN_INDEX, sourceKind, type SourceSplit } from "./learnRules"
import type { DayLearn, DaySide } from "./timerApi"
import { sideSeconds } from "./timerMaths"

// AB:OVERVIEW.TESTS:START
// Tests of the learn pills of the day screen (src/lib/dayLearn.ts, DECISIONS_LEARN.md 19ac, CONNECTIONS.md C107). Three promises are kept here: the seconds of a saved
// session are cut by its switch log with the SAME rule as learn_time_use in supabase/learn_schema.sql (and as the running line of the timer, timerMaths.sideSeconds);
// the blend of a pill is the blend of the item card (sourceBlend of learnCard.ts); and the words of the hover card and the tap line say what the session was.
// The content is the real one (PY-2, PYG-4, the sources of sources.ts); titles are read from it, so a new title in the content does not break these tests.

const squash = (text: string): string => text.replace(/\s+/g, " ").trim()
const IBM = "coursera/ibm-python/m1/1.3"

function learn(what: string | null, via: string | null, kind: DayLearn["kind"] = "first", sides: DaySide[] | null = null): DayLearn {
  return { what, via, kind, sides }
}
const side = (secs: number, via: string): DaySide => ({ secs, via })
const titleOf = (id: string): string => LEARN_INDEX.items.get(id)?.item.t ?? "NOT IN THE CONTENT"
const gateTitleOf = (tag: string): string => LEARN_INDEX.regions.get(gateRegionKey(tag) ?? "")?.region.task.t ?? "NOT IN THE CONTENT"

// learn_time_use, written again from the text of the SQL file (the text is checked below): the start source is piece 0 at 0 seconds, every entry of the log is
// the next piece, and a piece runs from least(its secs, active) to least(coalesce(the next secs, active), active), never below 0.
function sqlSplit(l: DayLearn, active: number): SourceSplit {
  const marks = [{ via: l.via, secs: 0 }, ...(l.sides ?? []).map((s) => ({ via: s.via as string | null, secs: s.secs }))]
  const split: SourceSplit = { coursera: 0, own: 0, other: 0 }
  marks.forEach((m, i) => {
    const lead = i + 1 < marks.length ? marks[i + 1].secs : null
    split[sourceKind(m.via)] += Math.max(0, Math.min(lead ?? active, active) - Math.min(m.secs, active))
  })
  return split
}

// The line of the running timer (timerMaths.sideSeconds), put in the same three groups.
function runningSplit(l: DayLearn, active: number): SourceSplit {
  const split: SourceSplit = { coursera: 0, own: 0, other: 0 }
  const log = (l.sides ?? []).map((s) => ({ at: "2026-12-07T01:30:00+00:00", secs: s.secs, via: s.via }))
  for (const [via, seconds] of Object.entries(sideSeconds(l.via, log, active))) split[sourceKind(via)] += seconds
  return split
}

const CUTS: [string, DayLearn, number][] = [
  ["no switch", learn("item:PY-2", IBM), 1320],
  ["no log at all", learn("item:PY-2", "own", "first", null), 900],
  ["an empty log", learn("item:PY-2", "own", "first", []), 900],
  ["one switch", learn("item:PD-5", IBM, "first", [side(1800, "own")]), 3300],
  ["two switches", learn("item:PD-5", IBM, "first", [side(600, "own"), side(1500, "nptel")]), 3000],
  ["a switch at 0", learn("item:PY-2", IBM, "first", [side(0, "own")]), 1200],
  ["a switch past the end", learn("item:PY-2", IBM, "first", [side(5000, "own")]), 1200],
  ["a source that comes back", learn("item:PY-2", IBM, "first", [side(300, "own"), side(900, IBM)]), 1500],
  ["marks out of order (the database never writes this)", learn("item:PY-2", IBM, "first", [side(900, "own"), side(300, "nptel")]), 1500],
  ["a session of 0 seconds", learn("item:PY-2", IBM, "first", [side(300, "own")]), 0],
]

describe("the seconds of a saved session by source (sessionSplit)", () => {
  it("still finds the rule of learn_time_use in the SQL file, word for word (if this fails, the SQL changed: change sessionSplit and the copy above with it)", () => {
    const sql = squash(learnSql)
    expect(sql).toContain("select 0 as pos, s.learn_via as via, 0 as secs union all select e.pos::integer, e.entry ->> 'via', (e.entry ->> 'secs')::integer from jsonb_array_elements(coalesce(s.sides, '[]'::jsonb)) with ordinality as e(entry, pos)")
    expect(sql).toContain("greatest(0, least(coalesce(lead(m.secs) over (order by m.pos), s.active_seconds), s.active_seconds) - least(m.secs, s.active_seconds)) as seconds")
  })

  it.each(CUTS)("cuts the switch log as the SQL does: %s", (_name, l, active) => {
    expect(sessionSplit(l, active)).toEqual(sqlSplit(l, active))
  })

  it.each(CUTS)("gives the same seconds as the running line of the timer: %s", (_name, l, active) => {
    expect(sessionSplit(l, active)).toEqual(runningSplit(l, active))
  })

  it("gives the plain numbers of the sample day (Coursera 30 min then own 25 min; two switches in a row)", () => {
    expect(sessionSplit(learn("item:PD-5", IBM, "first", [side(1800, "own")]), 3300)).toEqual({ coursera: 1800, own: 1500, other: 0 })
    expect(sessionSplit(learn("item:PD-5", IBM, "first", [side(600, "own"), side(1500, "nptel")]), 3000)).toEqual({ coursera: 600, own: 900, other: 1500 })
  })

  it("counts no source at the start as own work, and a length that is not a number, or below 0, as 0 seconds", () => {
    expect(sessionSplit(learn("item:PY-2", null, "first", [side(300, IBM)]), 900)).toEqual({ coursera: 600, own: 300, other: 0 })
    expect(sessionSplit(learn("item:PY-2", IBM), Number.NaN)).toEqual({ coursera: 0, own: 0, other: 0 })
    expect(sessionSplit(learn("item:PY-2", IBM), -60)).toEqual({ coursera: 0, own: 0, other: 0 })
  })
})

describe("the blend of a pill is the blend of the item card (splitBlend and sourceBlend of learnCard.ts)", () => {
  const SPLITS: SourceSplit[] = [
    { coursera: 1320, own: 0, other: 0 },
    { coursera: 0, own: 1320, other: 0 },
    { coursera: 0, own: 0, other: 1500 },
    { coursera: 1800, own: 1500, other: 0 },
    { coursera: 600, own: 1800, other: 600 },
    { coursera: 1, own: 9999, other: 0 },
    { coursera: 9999, own: 1, other: 0 },
    { coursera: 59, own: 61, other: 0 },
    { coursera: 30, own: 0, other: 0 },
  ]

  it.each(SPLITS)("gives the kind, the share and the words of the card for %o", (split) => {
    const card = sourceBlend(split)
    expect(card).not.toBeNull()
    expect(splitBlend(split)).toEqual({ blend: card?.kind, coursera: card?.coursera, label: card?.label })
  })

  it("keeps the share of a mix between 1 and 99, so a mix never looks like all own work or all Coursera", () => {
    expect(splitBlend({ coursera: 1, own: 9999, other: 0 })).toMatchObject({ blend: "mix", coursera: 1 })
    expect(splitBlend({ coursera: 9999, own: 1, other: 0 })).toMatchObject({ blend: "mix", coursera: 99 })
    expect(splitBlend({ coursera: 1800, own: 1500, other: 0 })).toEqual({ blend: "mix", coursera: 55, label: "Coursera 30 min \u00b7 own 25 min" })
  })

  it("draws a session of no seconds as own work with no words (the card has no bar for it: null)", () => {
    expect(sourceBlend({ coursera: 0, own: 0, other: 0 })).toBeNull()
    expect(splitBlend({ coursera: 0, own: 0, other: 0 })).toEqual({ blend: "own", coursera: 0, label: "" })
  })
})

describe("what the day screen draws for one learn session (dayLearnOf)", () => {
  it("gives null for a plain timer session: no label, or a label with neither an item, a gate nor a source", () => {
    expect(dayLearnOf(null, 900)).toBeNull()
    expect(dayLearnOf(undefined, 900)).toBeNull()
    expect(dayLearnOf(learn(null, null, null), 900)).toBeNull()
    expect(dayLearnOf(learn("item:py2", null), 900)).toBeNull()
  })

  it("an item of own work: the subject colour, a notch, its code and title, and own practice", () => {
    expect(dayLearnOf(learn("item:PY-2", "own"), 1320)).toEqual({
      mark: "item",
      again: false,
      subject: "python",
      subjectName: "Python",
      code: "PY-2",
      colour: SUBJECT_COLOURS.python,
      blend: "own",
      coursera: 0,
      label: "own 22 min",
      words: "PY-2 " + titleOf("PY-2") + " \u00b7 own practice",
      title: titleOf("PY-2"),
      via: "own practice",
      againWord: null,
    })
  })

  it("an item on Coursera: all blue (100) and the words of the source", () => {
    expect(dayLearnOf(learn("item:PY-3", IBM), 2700)).toMatchObject({ blend: "coursera", coursera: 100, label: "Coursera 45 min", words: "PY-3 " + titleOf("PY-3") + " \u00b7 via Coursera IBM Python 1.3" })
  })

  it("a mix: the Coursera share in whole percent, and both parts in the words instead of one source", () => {
    expect(dayLearnOf(learn("item:PD-5", IBM, "first", [side(1800, "own")]), 3300)).toMatchObject({
      subject: "pandas",
      colour: SUBJECT_COLOURS.pandas,
      blend: "mix",
      coursera: 55,
      words: "PD-5 " + titleOf("PD-5") + " \u00b7 Coursera 30 min \u00b7 own 25 min",
    })
  })

  it("a gate: the colour of the gate's subject, a double edge, the gate tag and the name of the region task", () => {
    expect(dayLearnOf(learn("gate:PYG-4", IBM, "first", [side(600, "own")]), 2400)).toMatchObject({
      mark: "gate",
      again: false,
      subject: "python",
      code: "PYG-4",
      colour: SUBJECT_COLOURS.python,
      blend: "mix",
      coursera: 25,
      words: "PYG-4 " + gateTitleOf("PYG-4") + " \u00b7 Coursera 10 min \u00b7 own 30 min",
    })
  })

  it("a source with no item or gate: the neutral grey, an open ring, the word Learning and No item", () => {
    expect(dayLearnOf(learn(null, "nptel", null), 1500)).toEqual({
      mark: "source",
      again: false,
      subject: null,
      subjectName: null,
      code: DAY_LEARN_NO_SUBJECT,
      colour: DAY_LEARN_NEUTRAL,
      blend: "own",
      coursera: 0,
      label: "other source 25 min",
      words: "No item \u00b7 via NPTEL",
      title: "",
      via: "via NPTEL",
      againWord: null,
    })
    expect(dayLearnOf(learn(null, "coursera/ibm-python/m2", null), 2100)).toMatchObject({ mark: "source", blend: "coursera", words: "No item \u00b7 via Coursera IBM Python, module 2" })
  })

  it("a review or a redo: the mark is hollow, the words say which and that the minutes are kept out of first pass", () => {
    expect(dayLearnOf(learn("item:PY-2", "own", "review"), 900)).toMatchObject({ mark: "item", again: true, colour: SUBJECT_COLOURS.python, words: "Review of PY-2 \u00b7 own practice \u00b7 kept out of first-pass minutes" })
    expect(dayLearnOf(learn("item:PY-2", IBM, "redo"), 900)).toMatchObject({ mark: "item", again: true, words: "Redo of PY-2 \u00b7 via Coursera IBM Python 1.3 \u00b7 kept out of first-pass minutes" })
    expect(dayLearnOf(learn("gate:PYG-4", "own", "review"), 900)).toMatchObject({ mark: "gate", again: true, words: "Review of PYG-4 \u00b7 own practice \u00b7 kept out of first-pass minutes" })
    expect(dayLearnOf(learn("item:PY-2", "own", "first"), 900)?.again).toBe(false)
    expect(dayLearnOf(learn("item:PY-2", "own", null), 900)?.again).toBe(false)
  })

  it("an item or a gate the content does not know: its code stays, with the neutral grey and no subject", () => {
    expect(dayLearnOf(learn("item:PY-999", "own"), 900)).toMatchObject({ mark: "item", subject: null, subjectName: null, code: "PY-999", colour: DAY_LEARN_NEUTRAL, words: "PY-999 \u00b7 own practice" })
    expect(dayLearnOf(learn("gate:PYG-99", "own"), 900)).toMatchObject({ mark: "gate", subject: null, code: "PYG-99", colour: DAY_LEARN_NEUTRAL, words: "PYG-99 \u00b7 own practice" })
  })

  it("reads a label that is not an item or a gate id as no item (the source still makes it a learn session)", () => {
    expect(dayLearnOf(learn("item:py2", "own"), 900)).toMatchObject({ mark: "source", code: DAY_LEARN_NO_SUBJECT, colour: DAY_LEARN_NEUTRAL, words: "No item \u00b7 own practice" })
    expect(dayLearnOf(learn("lesson:PY-2", IBM), 900)).toMatchObject({ mark: "source", words: "No item \u00b7 via Coursera IBM Python 1.3" })
  })

  // THE PIECES OF THE HOVER CARD (19ad): title, via and againWord are the same facts as words, apart, so the card can set each in its own voice. They must never say something else than words does.
  it("gives the pieces of the hover card apart: the title, the source in words, and Review or Redo", () => {
    expect(dayLearnOf(learn("item:PY-3", IBM), 2700)).toMatchObject({ title: titleOf("PY-3"), via: "via Coursera IBM Python 1.3", againWord: null })
    expect(dayLearnOf(learn("item:PD-5", IBM, "first", [side(1800, "own")]), 3300)).toMatchObject({ title: titleOf("PD-5"), via: "Coursera 30 min \u00b7 own 25 min", againWord: null })
    expect(dayLearnOf(learn("gate:PYG-4", IBM, "first", [side(600, "own")]), 2400)).toMatchObject({ title: gateTitleOf("PYG-4"), via: "Coursera 10 min \u00b7 own 30 min", againWord: null })
    expect(dayLearnOf(learn("item:PY-2", "own", "review"), 900)).toMatchObject({ title: titleOf("PY-2"), via: "own practice", againWord: "Review" })
    expect(dayLearnOf(learn("item:PY-2", IBM, "redo"), 900)).toMatchObject({ title: titleOf("PY-2"), via: "via Coursera IBM Python 1.3", againWord: "Redo" })
    expect(dayLearnOf(learn("gate:PYG-4", "own", "review"), 900)).toMatchObject({ title: gateTitleOf("PYG-4"), againWord: "Review" })
    // A source with no item has no title (the card says "No item" itself); an item the content does not know has none either.
    expect(dayLearnOf(learn(null, "coursera/ibm-python/m2", null), 2100)).toMatchObject({ title: "", via: "via Coursera IBM Python, module 2", againWord: null })
    expect(dayLearnOf(learn("item:PY-999", "own"), 900)).toMatchObject({ title: "", via: "own practice" })
  })

  it("the pieces and the words never disagree: the words are the head, the source and the kept-out note, put together", () => {
    const cases: DayLearn[] = [
      learn("item:PY-2", "own"),
      learn("item:PY-3", IBM),
      learn("item:PD-5", IBM, "first", [side(1800, "own")]),
      learn("gate:PYG-4", IBM, "first", [side(600, "own")]),
      learn("item:PY-2", "own", "review"),
      learn("item:PY-2", IBM, "redo"),
      learn(null, "nptel", null),
    ]
    for (const c of cases) {
      const got = dayLearnOf(c, 2400)
      expect(got).not.toBeNull()
      if (got === null) continue
      expect(got.words.includes(got.via)).toBe(true)
      expect(got.words.endsWith("kept out of first-pass minutes")).toBe(got.againWord !== null)
      if (got.title !== "") expect(got.words.includes(got.title) || got.againWord !== null).toBe(true)
    }
  })

  it("names the one source it used: own practice, a source of the catalogue, or what kind of source an unknown path is", () => {
    const words = (via: string | null): string | undefined => dayLearnOf(learn("item:PY-2", via), 900)?.words.split(" \u00b7 ")[1]
    expect(words("own")).toBe("own practice")
    expect(words("own/notes")).toBe("own practice")
    expect(words(null)).toBe("own practice")
    expect(words("nptel")).toBe("via NPTEL")
    expect(words("other/video")).toBe("via a video")
    expect(words("nowhere/x")).toBe("via another source")
    expect(words("coursera/zzz")).toBe("via Coursera")
  })

  it("names only sources that have seconds: a switch at 0 or past the end is not a second source", () => {
    expect(dayLearnOf(learn("item:PY-2", IBM, "first", [side(0, "own")]), 1200)).toMatchObject({ blend: "own", label: "own 20 min", words: "PY-2 " + titleOf("PY-2") + " \u00b7 own practice" })
    expect(dayLearnOf(learn("item:PY-2", IBM, "first", [side(5000, "own")]), 1200)).toMatchObject({ blend: "coursera", words: "PY-2 " + titleOf("PY-2") + " \u00b7 via Coursera IBM Python 1.3" })
    expect(dayLearnOf(learn("item:PY-2", IBM, "first", [side(300, IBM)]), 1200)?.words).toBe("PY-2 " + titleOf("PY-2") + " \u00b7 via Coursera IBM Python 1.3")
  })

  it("gives every subject its own colour of 19c and its name", () => {
    for (const subject of LEARN_INDEX.subjects) {
      const first = LEARN_INDEX.itemOrder.get(subject.id)?.[0]
      expect(first, subject.id).toBeDefined()
      const drawn = dayLearnOf(learn("item:" + first, "own"), 900)
      expect(drawn?.colour, subject.id).toBe(SUBJECT_COLOURS[subject.id])
      expect(drawn?.subjectName, subject.id).toBe(subject.name)
    }
    expect(Object.values(SUBJECT_COLOURS)).not.toContain(DAY_LEARN_NEUTRAL)
  })

  it("reads the subject from the content it is given (the real content when none is given)", () => {
    const noPython = buildLearnIndex(
      TIER1_SUBJECTS.filter((subject) => subject.id !== "python"),
      {},
      {},
    )
    expect(dayLearnOf(learn("item:PY-2", "own"), 900, noPython)).toMatchObject({ subject: null, colour: DAY_LEARN_NEUTRAL, words: "PY-2 \u00b7 own practice" })
    expect(dayLearnOf(learn("item:NP-4", "own"), 900, noPython)?.subject).toBe("numpy")
    expect(dayLearnOf(learn("item:PY-2", "own"), 900)?.subject).toBe("python")
  })

  it("keeps its fixed values: a sliver is under 8 minutes, the neutral grey, the word Learning", () => {
    expect(DAY_LEARN_SLIVER_MINUTES).toBe(8)
    expect(DAY_LEARN_NEUTRAL).toBe("#cfc8bf")
    expect(DAY_LEARN_NO_SUBJECT).toBe("Learning")
  })

  it("says only facts (no praise, no advice, no exclamation mark)", () => {
    const all = [
      dayLearnOf(learn("item:PY-2", "own"), 1320),
      dayLearnOf(learn("item:PD-5", IBM, "first", [side(1800, "own")]), 3300),
      dayLearnOf(learn("gate:PYG-4", IBM), 2400),
      dayLearnOf(learn(null, "nptel", null), 1500),
      dayLearnOf(learn("item:PY-2", "own", "redo"), 900),
    ]
    for (const drawn of all) expect(drawn?.words).not.toMatch(/great|well done|should|better|keep going|!/i)
  })
})
// AB:OVERVIEW.TESTS:END
