import { describe, expect, it } from "vitest"
import { SUBJECT_COLOURS } from "../data/learn/subjectColours"
import { DAY_LEARN_NEUTRAL } from "./dayLearn"
import { dayPaletteOf, OVERVIEW_CONDITIONS } from "./overviewCondition"
import { buildDayView } from "./overviewDay"
import { homeModel, mixHex, shareText, sharesOf, taskColour } from "./overviewHome"
import type { DayScore, DaySession } from "./timerApi"

// AB:OVERVIEW.TESTS:START
// Tests of the plain values and functions of the glass panel of the Overview (src/lib/overviewHome.ts, CONNECTIONS.md C108): the colour mixing, the colour of the n-th task, the shares that add up to 100, and the whole panel for a day (the tasks, the rows of the sessions, the condition and its tint). The days are built by hand on the clock of India, like the tests of the day model (overviewDay.test.ts).
const KOLKATA = "Asia/Kolkata"
const DAY = "2026-10-21"

function indiaTime(clock: string, addMinutes = 0): string {
  const [h, m] = clock.split(":").map(Number)
  const total = h * 60 + m - 330 + addMinutes
  const day = total < 0 ? "2026-10-20" : total >= 1440 ? "2026-10-22" : DAY
  const inDay = ((total % 1440) + 1440) % 1440
  const pad = (n: number) => String(n).padStart(2, "0")
  return day + "T" + pad(Math.floor(inDay / 60)) + ":" + pad(inDay % 60) + ":00+00:00"
}

let counter = 0
function session(at: string, minutes: number, tag: string | null, over: Partial<DaySession> = {}): DaySession {
  counter += 1
  return {
    id: "00000000-0000-4000-8000-" + String(counter).padStart(12, "0"),
    startedAt: indiaTime(at),
    endedAt: indiaTime(at, minutes),
    activeSeconds: minutes * 60,
    tz: KOLKATA,
    pauses: [],
    tag,
    ...over,
  }
}

function score(over: Partial<DayScore> = {}): DayScore {
  return {
    day: DAY,
    creditedMinutes: 130,
    word: "USUAL",
    usualMinutes: 80,
    usualIsStandIn: false,
    sessions: 4,
    shortSessions: 0,
    longestStretchMinutes: 52,
    countedMinutes: 142,
    countedOverElapsed: 0.5,
    unconfirmedMinutes: 0,
    overCapMinutes: 0,
    ...over,
  }
}

function model(sessions: DaySession[], over: Partial<DayScore> = {}) {
  return homeModel({ day: DAY, zone: KOLKATA, score: score({ sessions: sessions.length, ...over }), sessions })
}

// The four sessions of day-view.html: NPTEL 52 at 07:00, then STUDY 40, 28 and 22.
const HTML_SESSIONS = () => [session("07:00", 52, "NPTEL"), session("10:25", 40, "STUDY"), session("14:58", 28, "STUDY"), session("19:40", 22, "STUDY")]
const learn = (what: string | null, via: string | null = "own") => ({ learn: { what, via, kind: "first" as const, sides: null } })

describe("mixHex", () => {
  it("moves a colour towards another by a part", () => {
    expect(mixHex("#000000", "#ffffff", 0)).toBe("#000000")
    expect(mixHex("#000000", "#ffffff", 1)).toBe("#ffffff")
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080")
    expect(mixHex("#f59e0b", "#ffffff", 0.5)).toBe("#facf85")
  })

  it("keeps the part between 0 and 1 and reads a part that is not a number as 0", () => {
    expect(mixHex("#102030", "#ffffff", -3)).toBe("#102030")
    expect(mixHex("#102030", "#ffffff", 7)).toBe("#ffffff")
    expect(mixHex("#102030", "#ffffff", Number.NaN)).toBe("#102030")
  })

  it("refuses a colour that is not #rrggbb", () => {
    expect(() => mixHex("red", "#ffffff", 0.5)).toThrow("BAD_COLOUR")
    expect(() => mixHex("#fff", "#ffffff", 0.5)).toThrow("BAD_COLOUR")
    expect(() => mixHex("#ffffff", "#12345", 0.5)).toThrow("BAD_COLOUR")
  })
})

describe("taskColour", () => {
  it("gives the first four timer tasks the four colours of the condition, the brightest-but-one first", () => {
    const palette = dayPaletteOf("okay")
    expect([0, 1, 2, 3].map((n) => taskColour(palette, n))).toEqual([palette.qualities.deep, palette.qualities.solid, palette.qualities.meh, palette.qualities.flow])
  })

  it("makes the second round of four darker, the third darker still, and never the same as the first round", () => {
    const palette = dayPaletteOf("okay")
    expect(taskColour(palette, 4)).toBe("#c8a462")
    expect(taskColour(palette, 4)).toBe(mixHex(palette.qualities.deep, "#000000", 0.2))
    expect(taskColour(palette, 8)).toBe(mixHex(palette.qualities.deep, "#000000", 0.4))
    const eight = Array.from({ length: 12 }, (_, n) => taskColour(palette, n))
    expect(new Set(eight).size).toBe(12)
  })

  it("never goes darker than 60 percent towards black and reads a number below 0 as 0", () => {
    const palette = dayPaletteOf("good")
    expect(taskColour(palette, 40)).toBe(mixHex(palette.qualities.deep, "#000000", 0.6))
    expect(taskColour(palette, -5)).toBe(palette.qualities.deep)
  })

  it("has four different colours in every condition", () => {
    for (const condition of OVERVIEW_CONDITIONS) {
      const palette = dayPaletteOf(condition)
      expect(new Set([0, 1, 2, 3].map((n) => taskColour(palette, n))).size).toBe(4)
    }
  })
})

describe("sharesOf", () => {
  it("adds up to exactly 100 (largest remainder)", () => {
    expect(sharesOf([68 * 60, 52 * 60, 22 * 60])).toEqual([48, 37, 15])
    expect(sharesOf([1, 1, 1])).toEqual([34, 33, 33])
    expect(sharesOf([1, 1, 1, 1, 1, 1, 1])).toEqual([15, 15, 14, 14, 14, 14, 14])
    for (const seconds of [[5, 3, 2], [999, 1], [1, 2, 3, 4, 5, 6, 7, 8, 9], [37, 37, 26]]) {
      expect(sharesOf(seconds).reduce((a, b) => a + b, 0)).toBe(100)
    }
  })

  it("gives a whole task 100 and a tie to the earlier one", () => {
    expect(sharesOf([900])).toEqual([100])
    expect(sharesOf([50, 50, 1])).toEqual([50, 49, 1])
  })

  it("is all zeros for no time, for no task, and never negative", () => {
    expect(sharesOf([])).toEqual([])
    expect(sharesOf([0, 0])).toEqual([0, 0])
    expect(sharesOf([-5, 0])).toEqual([0, 0])
    expect(sharesOf([-5, 60])).toEqual([0, 100])
  })
})

describe("shareText", () => {
  it("writes a whole percent and <1% for a task that rounds to nothing", () => {
    expect(shareText(48)).toBe("48%")
    expect(shareText(1)).toBe("1%")
    expect(shareText(100)).toBe("100%")
    expect(shareText(0)).toBe("<1%")
  })
})

describe("homeModel: the day of day-view.html", () => {
  const m = model(HTML_SESSIONS())

  it("has one task for each timer tag, the most time first, with its time and its share", () => {
    expect(m.tasks.map((t) => t.label)).toEqual(["STUDY", "NPTEL"])
    expect(m.tasks.map((t) => t.seconds)).toEqual([90 * 60, 52 * 60])
    expect(m.tasks.map((t) => t.span)).toEqual(["1h 30m", "52m"])
    expect(m.tasks.map((t) => t.share)).toEqual([63, 37])
    expect(m.tasks.map((t) => t.shareText)).toEqual(["63%", "37%"])
  })

  it("gives the colours in the order the tasks first appear in the day, not in the order of their time", () => {
    const palette = dayPaletteOf("okay")
    // NPTEL starts first (07:00) and has the first colour, although STUDY has more time.
    expect(m.tasks.map((t) => t.colour)).toEqual([palette.qualities.solid, palette.qualities.deep])
  })

  it("has one row for each session, the latest first, with its clock, its name, its time and the colour of its task", () => {
    const palette = dayPaletteOf("okay")
    expect(m.sessions.map((s) => s.clock)).toEqual(["19:40\u201320:02", "14:58\u201315:26", "10:25\u201311:05", "07:00\u201307:52"])
    expect(m.sessions.map((s) => s.name)).toEqual(["STUDY", "STUDY", "STUDY", "NPTEL"])
    expect(m.sessions.map((s) => s.span)).toEqual(["22m", "28m", "40m", "52m"])
    expect(m.sessions.map((s) => s.colour)).toEqual([palette.qualities.solid, palette.qualities.solid, palette.qualities.solid, palette.qualities.deep])
  })

  it("has the condition of the day and its bright colour", () => {
    expect(m.condition).toBe("okay")
    expect(m.accent).toBe(dayPaletteOf("okay").accent)
  })
})

describe("homeModel: the condition", () => {
  it("follows the credited minutes of the day score, with the tint of that condition", () => {
    const cases: [number, string][] = [
      [0, "unknown"],
      [60, "notEnough"],
      [130, "okay"],
      [250, "good"],
    ]
    for (const [minutes, condition] of cases) {
      const m = model(HTML_SESSIONS(), { creditedMinutes: minutes })
      expect(m.condition).toBe(condition)
      expect(m.accent).toBe(dayPaletteOf(m.condition).accent)
    }
  })

  it("takes the colours of the tasks from the condition, so the panel goes with the background", () => {
    const rose = model(HTML_SESSIONS(), { creditedMinutes: 60 })
    expect(rose.tasks.map((t) => t.colour)).toEqual([dayPaletteOf("notEnough").qualities.solid, dayPaletteOf("notEnough").qualities.deep])
  })
})

describe("homeModel: a colour keeps its task while the day goes on", () => {
  it("does not swap two colours when the second task passes the first in time", () => {
    const early = model([session("08:00", 40, "A"), session("09:00", 10, "B")])
    const late = model([session("08:00", 40, "A"), session("09:00", 10, "B"), session("10:00", 60, "B")])
    const colourOf = (m: ReturnType<typeof model>, label: string) => m.tasks.find((t) => t.label === label)?.colour
    expect(late.tasks.map((t) => t.label)).toEqual(["B", "A"])
    expect(colourOf(late, "A")).toBe(colourOf(early, "A"))
    expect(colourOf(late, "B")).toBe(colourOf(early, "B"))
  })

  it("gives five timer tasks five different colours", () => {
    const m = model([session("06:00", 10, "A"), session("07:00", 10, "B"), session("08:00", 10, "C"), session("09:00", 10, "D"), session("10:00", 10, "E")])
    expect(new Set(m.tasks.map((t) => t.colour)).size).toBe(5)
  })
})

describe("homeModel: learn sessions", () => {
  it("groups a learn session by its subject, with the colour of the subject and the code and title of the item as its name", () => {
    const m = model([session("07:00", 40, null, learn("item:PY-2")), session("09:00", 20, null, learn("gate:PYG-4"))])
    expect(m.tasks.map((t) => t.label)).toEqual(["Python"])
    expect(m.tasks[0].seconds).toBe(60 * 60)
    expect(m.tasks[0].colour).toBe(SUBJECT_COLOURS.python)
    expect(m.sessions.map((s) => s.name)).toEqual(["PYG-4 The guessing referee", "PY-2 Variables: a value under a name"])
    expect(m.sessions.map((s) => s.colour)).toEqual([SUBJECT_COLOURS.python, SUBJECT_COLOURS.python])
  })

  it("never lumps a learn session with a timer tag of the same name", () => {
    const m = model([session("07:00", 30, "Python"), session("09:00", 40, null, learn("item:PY-2"))])
    expect(m.tasks.map((t) => t.label)).toEqual(["Python", "Python"])
    expect(m.tasks.map((t) => t.seconds)).toEqual([40 * 60, 30 * 60])
    expect(m.tasks.map((t) => t.colour)).toEqual([SUBJECT_COLOURS.python, dayPaletteOf("okay").qualities.deep])
    expect(new Set(m.tasks.map((t) => t.key)).size).toBe(2)
  })

  it("calls a session with a source and no item Learning, in the neutral grey", () => {
    const m = model([session("07:00", 10, null, learn(null))])
    expect(m.tasks.map((t) => t.label)).toEqual(["Learning"])
    expect(m.tasks[0].colour).toBe(DAY_LEARN_NEUTRAL)
    expect(m.sessions[0].name).toBe("Learning")
  })

  it("does not use up a timer colour on a learn task", () => {
    const m = model([session("07:00", 40, null, learn("item:PY-2")), session("09:00", 20, "STUDY")])
    expect(m.tasks.find((t) => t.label === "STUDY")?.colour).toBe(dayPaletteOf("okay").qualities.deep)
  })
})

describe("homeModel: the same tasks as the tag bar of the whole day screen", () => {
  const days: [string, DaySession[]][] = [
    ["the day of day-view.html", HTML_SESSIONS()],
    ["timer tags, no tag and learn together", [session("06:30", 25, null), session("07:00", 40, null, learn("item:PY-2")), session("09:00", 33, "STUDY"), session("11:00", 12, null), session("13:00", 8, null, learn(null)), session("15:00", 50, "NPTEL")]],
    ["one session", [session("12:00", 17, "STUDY")]],
  ]
  for (const [name, sessions] of days) {
    it("keeps the labels, the order and the minutes of the tag bar: " + name, () => {
      const m = model(sessions)
      const bar = buildDayView({ day: DAY, sessions, score: score({ sessions: sessions.length }), deviceZone: KOLKATA }).tagBar
      expect(m.tasks.map((t) => t.label)).toEqual(bar.map((part) => part.label))
      expect(m.tasks.map((t) => Math.round(t.seconds / 60))).toEqual(bar.map((part) => part.minutes))
      expect(m.tasks.reduce((sum, t) => sum + t.share, 0)).toBe(100)
    })
  }
})

describe("homeModel: a session with no tag and an empty day", () => {
  it("calls a session with no tag No tag", () => {
    const m = model([session("07:00", 20, null)])
    expect(m.tasks.map((t) => t.label)).toEqual(["No tag"])
    expect(m.sessions[0].name).toBe("No tag")
  })

  it("has no task and no row for a day with no session, in the look of Atmosphere", () => {
    const m = model([], { sessions: 0, creditedMinutes: 0, word: "NO SESSION", countedOverElapsed: null })
    expect(m.tasks).toEqual([])
    expect(m.sessions).toEqual([])
    expect(m.condition).toBe("unknown")
    expect(m.accent).toBe(dayPaletteOf("unknown").accent)
  })

  it("throws for a day that cannot be laid out, so the screen can show its error line: a day that is not a day, or a start that is not a time", () => {
    expect(() => homeModel({ day: "not a day", zone: KOLKATA, score: score(), sessions: HTML_SESSIONS() })).toThrow()
    expect(() => model([session("09:00", 30, "STUDY", { startedAt: "not a time" })])).toThrow()
  })
})
// AB:OVERVIEW.TESTS:END
