// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The real database client is never made: no test calls the network. The database is the stand-in of floorsFakeDb.ts.
vi.mock("@/lib/supabase", () => ({ supabase: null }))

import FloorsScreen, { AWAY_DIALOG_QUERY, AWAY_FLIPPING, HOLD_MS, LIVE_SCORE_MS, RIDE_MS, STILL_QUERY, TOAST_MS } from "./FloorsScreen"
import { FloorsError } from "@/lib/floorsApi"
import { fakePorts, newWorld, type FakeWorld } from "@/lib/floorsFakeDb"
import { pressMoveUpFrom, pressSkipToday, startFloors, type FloorsPorts } from "@/lib/floorsSync"

// The tests of src/components/FloorsScreen.tsx (Packet 13D, a floor that opens in place: Packet 13E, SKIP TODAY and the settings of a floor: Packet 13F, the away sheet: Packet 13G). The state is made by the real rules behind a fake database.
const DAY0 = "2026-03-01"

function noonOf(day: string): number {
  return Date.parse(day + "T12:00:00Z")
}

let w: FakeWorld
let ports: FloorsPorts
let root: Root | null = null
let container: HTMLElement | null = null

async function settle(ms = 0): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

async function mount(): Promise<void> {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root?.render(createElement(FloorsScreen, { ports }))
    await vi.advanceTimersByTimeAsync(0)
  })
}

function goTo(day: string): void {
  w.nowMs = noonOf(day)
  w.db.utcToday = day
}

function text(selector: string): string {
  return container?.querySelector(selector)?.textContent ?? ""
}

function all(selector: string): Element[] {
  return Array.from(container?.querySelectorAll(selector) ?? [])
}

function kindsOfHere(): string[] {
  return all('[data-here="on"] .ab-floors-win').map((e) => e.getAttribute("data-kind") ?? "")
}

function styleOf(selector: string): CSSStyleDeclaration {
  const element = container?.querySelector<HTMLElement>(selector) ?? null
  if (element === null) throw new Error("not found: " + selector)
  return element.style
}

function barScale(): string {
  return styleOf(".ab-floors-meter u").transform
}

async function click(label: string): Promise<void> {
  const button = all("button").find((b) => b.textContent === label) as HTMLButtonElement | undefined
  expect(button).toBeDefined()
  await act(async () => {
    button?.click()
    await vi.advanceTimersByTimeAsync(0)
  })
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  vi.setSystemTime(Date.parse("2026-03-01T12:00:00Z"))
  w = newWorld(DAY0, noonOf(DAY0))
  ports = fakePorts(w)
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true })
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.useRealTimers()
})

describe("FloorsScreen: before the first reading and before Floors was started", () => {
  it("says LOADING until the first reading arrives", () => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => root?.render(createElement(FloorsScreen, { ports })))
    expect(container.querySelector(".ab-floors")?.getAttribute("data-status")).toBe("loading")
    expect(container.textContent).toContain("LOADING")
    expect(all(".ab-floors-tower")).toHaveLength(0)
  })

  it("shows the start step, and does not start Floors by itself", async () => {
    await mount()
    await settle(LIVE_SCORE_MS * 3)
    expect(text(".ab-floors")).toContain("START FLOORS")
    expect(text(".ab-floors")).toContain("Day 1 is today, on floor 1.")
    expect(all(".ab-floors-tower")).toHaveLength(0)
    expect(await ports.load()).toBeNull()
  })

  it("starts Floors only when the button is pressed, and then draws the tower with day 1 of floor 1 as today", async () => {
    await mount()
    await click("START FLOORS")
    expect(all(".ab-floors-row")).toHaveLength(7)
    expect(text(".ab-floors-num")).toBe("01")
    expect(text(".ab-floors-name")).toBe("First step")
    expect(text(".ab-floors-bar")).toContain("ATTEMPT 1 · DAY 1 OF 14")
    expect(all('[data-here="on"]')).toHaveLength(1)
    expect(container?.querySelector('[data-here="on"] .ab-floors-tap')?.getAttribute("aria-label")).toBe("Floor 1, First step, you are here, 0 of 14 days")
    expect(kindsOfHere()).toEqual(["today", ...Array<string>(13).fill("blank")])
    expect(await ports.load()).not.toBeNull()
  })
})

describe("FloorsScreen: the tower from real data", () => {
  async function startedAt(day: string): Promise<void> {
    goTo(day)
    await startFloors(ports)
  }

  it("draws the highest floor on top, the car and the lit shaft up to the current floor", async () => {
    await startedAt(DAY0)
    await mount()
    const rows = all(".ab-floors-row")
    expect(rows.map((r) => r.querySelector(".ab-floors-no")?.textContent)).toEqual(["07", "06", "05", "04", "03", "02", "01"])
    expect(container?.querySelector(".ab-floors-col .ab-floors-tower")).not.toBeNull()
    expect(all(".ab-floors-car")).toHaveLength(1)
    expect(rows[6].querySelector(".ab-floors-car")).not.toBeNull()
    expect(rows.map((r) => r.querySelector(".ab-floors-shaft")?.getAttribute("data-lit"))).toEqual([null, null, null, null, null, null, "on"])
    expect(rows.map((r) => r.querySelectorAll(".ab-floors-win").length)).toEqual([56, 49, 42, 35, 28, 21, 14])
  })

  it("lights a hit for every closed day and puts today after them", async () => {
    await startedAt(DAY0)
    w.scores["2026-03-01"] = { minutes: 100, sessions: 1 }
    w.scores["2026-03-02"] = { minutes: 100, sessions: 1 }
    w.scores["2026-03-03"] = { minutes: 100, sessions: 1 }
    goTo("2026-03-04")
    await mount()
    expect(kindsOfHere()).toEqual(["hit", "hit", "hit", "today", ...Array<string>(10).fill("blank")])
    expect(text(".ab-floors-bar")).toContain("DAY 4 OF 14")
    expect(all('[data-kind="miss"]')).toHaveLength(0)
  })

  it("shows today's live score with the target, a bar and a window that fills, and updates it every minute", async () => {
    await startedAt(DAY0)
    w.scores[DAY0] = { minutes: 33.6, sessions: 1 }
    await mount()
    expect(text(".ab-floors-score")).toBe("33 / 60")
    expect(barScale()).toBe("scaleX(0.56)")
    expect(styleOf('[data-kind="today"]').getPropertyValue("--ab-floors-p")).toBe("0.56")
    w.scores[DAY0] = { minutes: 70, sessions: 2 }
    await settle(LIVE_SCORE_MS)
    expect(text(".ab-floors-score")).toBe("70 / 60")
    expect(barScale()).toBe("scaleX(1)")
    expect(kindsOfHere()[0]).toBe("today")
  })

  it("shows a dash when the live score cannot be read, and still draws the tower", async () => {
    await startedAt(DAY0)
    ports = { ...ports, dayScore: async () => Promise.reject(new Error("no score")) }
    await mount()
    expect(text(".ab-floors-score")).toContain("–")
    expect(barScale()).toBe("scaleX(0)")
    expect(all(".ab-floors-row")).toHaveLength(7)
  })

  it("hides the target and the bar when the floor is done, and says CLEARED", async () => {
    await startedAt(DAY0)
    for (let i = 0; i < 14; i++) w.scores[new Date(Date.parse(DAY0 + "T00:00:00Z") + i * 86400000).toISOString().slice(0, 10)] = { minutes: 100, sessions: 1 }
    goTo("2026-03-15")
    await mount()
    expect(text(".ab-floors-bar")).toContain("ATTEMPT 1 · CLEARED")
    expect(kindsOfHere()).toEqual(Array<string>(14).fill("hit"))
    expect(all(".ab-floors-meter")).toHaveLength(0)
    expect(text(".ab-floors-score")).not.toContain("/")
  })

  it("says in one line which day a running timer holds open", async () => {
    await startedAt(DAY0)
    goTo("2026-03-04")
    w.open = { started_at: "2026-03-02T10:00:00+00:00", tz: "UTC", status: "running", paused_at: null, paused_seconds: 0, cap_at: "2099-01-01T00:00:00+00:00" }
    await mount()
    expect(text(".ab-floors")).toContain("A timer from 2026-03-02 is still running. That day stays open until it ends.")
  })
})

describe("FloorsScreen: no connection and problems", () => {
  it("says there is no connection and tries again when the button is pressed", async () => {
    w.down = new FloorsError("NO_CONNECTION")
    await mount()
    expect(text(".ab-floors")).toContain("No connection. Floors needs one.")
    w.down = null
    await click("TRY AGAIN")
    expect(text(".ab-floors")).toContain("START FLOORS")
  })

  it("names the problem in small letters", async () => {
    w.down = new FloorsError("BAD_REPLY")
    await mount()
    expect(text(".ab-floors")).toContain("Floors could not be read.")
    expect(text(".ab-floors-small")).toBe("BAD_REPLY")
  })

  it("keeps the tower and says so in one line when a later reading is lost", async () => {
    goTo(DAY0)
    await startFloors(ports)
    await mount()
    expect(all(".ab-floors-row")).toHaveLength(7)
    w.down = new FloorsError("NO_CONNECTION")
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(all(".ab-floors-row")).toHaveLength(7)
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
  })
})

describe("FloorsScreen: a floor opens in place (Packet 13E)", () => {
  async function startedAt(day: string): Promise<void> {
    goTo(day)
    await startFloors(ports)
  }

  // the highest floor is drawn first, so floor 7 is the first row and floor 1 the last
  function rowOf(floor: number): Element {
    return all(".ab-floors-row")[7 - floor]
  }

  function tapOf(floor: number): HTMLButtonElement {
    return rowOf(floor).querySelector(".ab-floors-tap") as HTMLButtonElement
  }

  async function press(floor: number): Promise<void> {
    await act(async () => {
      tapOf(floor).click()
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  function openFloorsNow(): number[] {
    return all('.ab-floors-row[data-open="on"]').map((r) => 7 - all(".ab-floors-row").indexOf(r))
  }

  function dayTexts(floor: number): string[][] {
    return Array.from(rowOf(floor).querySelectorAll(".ab-floors-day")).map((d) => [d.querySelector("b")?.textContent ?? "", d.querySelector("small")?.textContent ?? ""])
  }

  it("opens nothing until a head is pressed, and every head is a button that says what it is", async () => {
    await startedAt(DAY0)
    await mount()
    expect(all(".ab-floors-panel")).toHaveLength(0)
    expect(container?.querySelector(".ab-floors-tower")?.getAttribute("data-open")).toBeNull()
    expect(all(".ab-floors-tap")).toHaveLength(7)
    expect(all(".ab-floors-tap").map((b) => b.getAttribute("aria-expanded"))).toEqual(Array<string>(7).fill("false"))
    expect(tapOf(7).getAttribute("aria-label")).toBe("Floor 7, The summit, 0 of 56 days")
    expect(tapOf(1).getAttribute("aria-label")).toBe("Floor 1, First step, you are here, 0 of 14 days")
  })

  it("opens a floor under its head with its name, Target, Days and skips, and squeezes the others", async () => {
    await startedAt(DAY0)
    await mount()
    await press(3)
    expect(openFloorsNow()).toEqual([3])
    expect(all(".ab-floors-panel")).toHaveLength(1)
    expect(rowOf(3).querySelector(".ab-floors-panel")).not.toBeNull()
    expect(container?.querySelector(".ab-floors-tower")?.getAttribute("data-open")).toBe("on")
    expect(all(".ab-floors-tap").map((b) => b.getAttribute("aria-expanded"))).toEqual(["false", "false", "false", "false", "true", "false", "false"])
    const panel = rowOf(3).querySelector(".ab-floors-panel") as HTMLElement
    expect(tapOf(3).getAttribute("aria-controls")).toBe(panel.id)
    expect(text(".ab-floors-pname")).toBe("Building heat")
    expect(Array.from(panel.querySelectorAll("dt")).map((e) => e.textContent)).toEqual(["Target", "Days", "Skips"])
    expect(Array.from(panel.querySelectorAll("dd")).slice(0, 2).map((e) => e.textContent)).toEqual(["120", "28"])
  })

  it("closes the open floor when another is pressed, and when the same one is pressed again", async () => {
    await startedAt(DAY0)
    await mount()
    await press(3)
    await press(6)
    expect(openFloorsNow()).toEqual([6])
    expect(all(".ab-floors-panel")).toHaveLength(1)
    await press(6)
    expect(openFloorsNow()).toEqual([])
    expect(all(".ab-floors-panel")).toHaveLength(0)
    expect(container?.querySelector(".ab-floors-tower")?.getAttribute("data-open")).toBeNull()
    expect(all(".ab-floors-tap").map((b) => b.getAttribute("aria-expanded"))).toEqual(Array<string>(7).fill("false"))
  })

  it("writes under each day its number, the minutes of a hit, SKIP for a skip, today's live number, and nothing for a day to come", async () => {
    await startedAt(DAY0)
    w.scores["2026-03-01"] = { minutes: 100.9, sessions: 1 }
    goTo("2026-03-02")
    expect((await pressSkipToday(ports)).kind).toBe("done")
    w.scores["2026-03-02"] = { minutes: 12, sessions: 1 }
    w.scores["2026-03-03"] = { minutes: 33.6, sessions: 1 }
    goTo("2026-03-03")
    await mount()
    await press(1)
    expect(dayTexts(1).slice(0, 5)).toEqual([
      ["1", "100"],
      ["2", "SKIP"],
      ["3", "33"],
      ["4", ""],
      ["5", ""],
    ])
    expect(rowOf(1).querySelectorAll(".ab-floors-day")).toHaveLength(14)
    expect(Array.from(rowOf(1).querySelectorAll(".ab-floors-day")).slice(0, 4).map((d) => d.getAttribute("data-kind"))).toEqual(["hit", "skip", "today", "blank"])
    expect(rowOf(1).querySelectorAll(".ab-floors-day")[0].getAttribute("aria-label")).toBe("Day 1, hit, 100 minutes")
  })

  it("keeps an open floor open when the live score is read again, and updates today's number in it", async () => {
    await startedAt(DAY0)
    w.scores[DAY0] = { minutes: 20, sessions: 1 }
    await mount()
    await press(1)
    expect(dayTexts(1)[0]).toEqual(["1", "20"])
    w.scores[DAY0] = { minutes: 45.5, sessions: 1 }
    await settle(LIVE_SCORE_MS)
    expect(openFloorsNow()).toEqual([1])
    expect(dayTexts(1)[0]).toEqual(["1", "45"])
  })

  it("shows a dash for today in an open floor when the live score cannot be read", async () => {
    await startedAt(DAY0)
    ports = { ...ports, dayScore: async () => Promise.reject(new Error("no score")) }
    await mount()
    await press(1)
    expect(dayTexts(1)[0]).toEqual(["1", "–"])
  })

  it("lights the skip dots by the skips left: a used skip is an empty ring", async () => {
    await startedAt(DAY0)
    w.scores["2026-03-01"] = { minutes: 100, sessions: 1 }
    goTo("2026-03-02")
    await pressSkipToday(ports)
    w.scores["2026-03-02"] = { minutes: 5, sessions: 1 }
    goTo("2026-03-03")
    await mount()
    await press(1)
    const used = Array.from(rowOf(1).querySelectorAll(".ab-floors-dot")).map((d) => d.getAttribute("data-on"))
    expect(used).toEqual([null])
    expect(rowOf(1).querySelector(".ab-floors-dots")?.getAttribute("aria-label")).toBe("0 of 1 skip left")
    await press(3)
    expect(Array.from(rowOf(3).querySelectorAll(".ab-floors-dot")).map((d) => d.getAttribute("data-on"))).toEqual(["on", "on"])
    expect(rowOf(3).querySelector(".ab-floors-dots")?.getAttribute("aria-label")).toBe("2 of 2 skips left")
  })

  it("lights the shaft of the open floor up to the floor you are on, and not above it", async () => {
    await startedAt(DAY0)
    await mount()
    await press(1)
    expect(rowOf(1).querySelector(".ab-floors-panel .ab-floors-shaft")?.getAttribute("data-lit")).toBe("on")
    await press(5)
    expect(rowOf(5).querySelector(".ab-floors-panel .ab-floors-shaft")?.getAttribute("data-lit")).toBeNull()
  })

  it("keeps the car in the head of its own floor, whichever floor is open", async () => {
    await startedAt(DAY0)
    await mount()
    for (const floor of [5, 1, 7]) {
      await press(floor)
      expect(all(".ab-floors-car")).toHaveLength(1)
      expect(tapOf(1).querySelector(".ab-floors-car")).not.toBeNull()
      await press(floor)
    }
  })

  it("shows a cleared floor with the attempt that cleared it, and the floor above it with today first", async () => {
    await startedAt(DAY0)
    for (let i = 0; i < 14; i++) w.scores[new Date(Date.parse(DAY0 + "T00:00:00Z") + i * 86400000).toISOString().slice(0, 10)] = { minutes: 100, sessions: 1 }
    goTo("2026-03-15")
    expect((await pressMoveUpFrom(ports, 1)).kind).toBe("done")
    await mount()
    expect(text(".ab-floors-num")).toBe("02")
    await press(1)
    expect(dayTexts(1)).toEqual(Array.from({ length: 14 }, (_, i) => [String(i + 1), "100"]))
    expect(Array.from(rowOf(1).querySelectorAll(".ab-floors-dot")).map((d) => d.getAttribute("data-on"))).toEqual(["on"])
    await press(2)
    expect(openFloorsNow()).toEqual([2])
    expect(rowOf(2).querySelectorAll(".ab-floors-day")[0].getAttribute("data-kind")).toBe("today")
    expect(rowOf(2).querySelectorAll(".ab-floors-day")).toHaveLength(21)
  })

  it("keeps an open floor open when a later reading is lost, and says so in one line", async () => {
    await startedAt(DAY0)
    await mount()
    await press(4)
    w.down = new FloorsError("NO_CONNECTION")
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(openFloorsNow()).toEqual([4])
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
  })
})

describe("FloorsScreen: SKIP TODAY (Packet 13F)", () => {
  async function startedAt(day: string): Promise<void> {
    goTo(day)
    await startFloors(ports)
  }

  function skipButton(): HTMLButtonElement {
    const b = container?.querySelector<HTMLButtonElement>(".ab-floors-skipbtn") ?? null
    if (b === null) throw new Error("no SKIP TODAY button")
    return b
  }

  async function readAgain(): Promise<void> {
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  // closes the days from DAY0 on with the minutes given (a day not in the list has one session of "fallback" minutes)
  function score(days: number, minutes: number): void {
    for (let i = 0; i < days; i++) w.scores[new Date(Date.parse(DAY0 + "T00:00:00Z") + i * 86400000).toISOString().slice(0, 10)] = { minutes, sessions: 1 }
  }

  it("draws SKIP TODAY under today's score, ready to press, with no line and nothing said", async () => {
    await startedAt(DAY0)
    await mount()
    expect(skipButton().textContent).toBe("SKIP TODAY")
    expect(skipButton().disabled).toBe(false)
    expect(skipButton().getAttribute("aria-label")).toBe("SKIP TODAY")
    expect(all(".ab-floors-skipline")).toHaveLength(0)
    expect(text(".ab-floors-skip [role=status]")).toBe("")
    const now = container?.querySelector(".ab-floors-now") ?? null
    const box = container?.querySelector(".ab-floors-skip") ?? null
    expect(now !== null && box !== null && (now.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0).toBe(true)
    expect(container?.querySelector(".ab-floors-head")?.contains(box)).toBe(true)
  })

  it("presses today's skip: the database holds it for today, and the button is drawn pressed and shut with no new visible word", async () => {
    await startedAt(DAY0)
    await mount()
    await click("SKIP TODAY")
    expect(w.db.applies).toBe(1)
    expect(w.db.tables?.pendingSkip).toBe(DAY0)
    expect(skipButton().disabled).toBe(true)
    expect(skipButton().textContent).toBe("SKIP TODAY")
    expect(skipButton().getAttribute("aria-label")).toBe("SKIP TODAY, pressed")
    expect(container?.querySelector(".ab-floors-skip")?.getAttribute("data-pressed")).toBe("on")
    expect(text(".ab-floors-skip [role=status]")).toBe("Skip pressed for today.")
    expect(all(".ab-floors-skipline")).toHaveLength(0)
  })

  it("does not send a second skip when the pressed button is pressed again", async () => {
    await startedAt(DAY0)
    await mount()
    await click("SKIP TODAY")
    await act(async () => {
      skipButton().click()
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(w.db.applies).toBe(1)
  })

  it("lights the day as a skip when it closes below the target, and then says that no skips are left", async () => {
    await startedAt(DAY0)
    await mount()
    await click("SKIP TODAY")
    w.scores[DAY0] = { minutes: 5, sessions: 1 }
    goTo("2026-03-02")
    await readAgain()
    expect(kindsOfHere().slice(0, 2)).toEqual(["skip", "today"])
    expect(text(".ab-floors-skipline")).toBe("No skips left in this attempt.")
    expect(skipButton().disabled).toBe(true)
    expect(container?.querySelector(".ab-floors-skip")?.getAttribute("data-pressed")).toBeNull()
  })

  it("lights the day as a hit when a pressed skip still reaches the target, and the skip comes back (P2)", async () => {
    await startedAt(DAY0)
    await mount()
    await click("SKIP TODAY")
    w.scores[DAY0] = { minutes: 100, sessions: 1 }
    goTo("2026-03-02")
    await readAgain()
    expect(kindsOfHere().slice(0, 2)).toEqual(["hit", "today"])
    expect(skipButton().disabled).toBe(false)
    expect(all(".ab-floors-skipline")).toHaveLength(0)
    await act(async () => {
      ;(all(".ab-floors-tap")[6] as HTMLElement).click()
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(Array.from(container?.querySelectorAll(".ab-floors-row[data-here=\"on\"] .ab-floors-dot") ?? []).map((d) => d.getAttribute("data-on"))).toEqual(["on"])
  })

  it("says why in one line, with the words of the owner, when it is the last day of the floor", async () => {
    await startedAt(DAY0)
    score(13, 100)
    goTo("2026-03-14")
    await mount()
    expect(skipButton().disabled).toBe(true)
    expect(text(".ab-floors-skipline")).toBe("No skip on a floor's last day.")
    expect(skipButton().getAttribute("aria-describedby")).toBe(container?.querySelector(".ab-floors-skipline")?.id)
  })

  it("says why in one line when the skip budget of the attempt is used", async () => {
    await startedAt(DAY0)
    await pressSkipToday(ports)
    w.scores[DAY0] = { minutes: 5, sessions: 1 }
    goTo("2026-03-02")
    await mount()
    expect(skipButton().disabled).toBe(true)
    expect(text(".ab-floors-skipline")).toBe("No skips left in this attempt.")
  })

  it("says why in one line on the day after a skip when the budget still has a skip (a stand-in floor with two skips)", async () => {
    await startedAt(DAY0)
    // the stand-in database is changed by hand so that attempt 1 has two skips (the real floors with two skips are 3 and 4)
    const tables = w.db.tables
    if (tables === null) throw new Error("not started")
    tables.settings[0].skips = 2
    tables.attempts[0].skips = 2
    await pressSkipToday(ports)
    w.scores[DAY0] = { minutes: 5, sessions: 1 }
    goTo("2026-03-02")
    await mount()
    expect(skipButton().disabled).toBe(true)
    expect(text(".ab-floors-skipline")).toBe("No skip the day after a skip.")
  })

  it("draws it shut with no line while a running timer holds a day open", async () => {
    await startedAt(DAY0)
    goTo("2026-03-04")
    w.open = { started_at: "2026-03-02T10:00:00+00:00", tz: "UTC", status: "running", paused_at: null, paused_seconds: 0, cap_at: "2099-01-01T00:00:00+00:00" }
    await mount()
    expect(skipButton().disabled).toBe(true)
    expect(all(".ab-floors-skipline")).toHaveLength(0)
    expect(container?.querySelector(".ab-floors-skip")?.getAttribute("data-pressed")).toBeNull()
  })

  it("is not drawn while the floor waits for Move Up, and is back on the floor above", async () => {
    await startedAt(DAY0)
    score(14, 100)
    goTo("2026-03-15")
    await mount()
    expect(all(".ab-floors-skip")).toHaveLength(0)
    expect(all(".ab-floors-skipbtn")).toHaveLength(0)
    expect((await pressMoveUpFrom(ports, 1)).kind).toBe("done")
    await readAgain()
    expect(text(".ab-floors-num")).toBe("02")
    expect(skipButton().disabled).toBe(false)
  })

  it("keeps the button open and says so in one line when the press is lost, and works when it is pressed again", async () => {
    await startedAt(DAY0)
    await mount()
    w.down = new FloorsError("NO_CONNECTION")
    await click("SKIP TODAY")
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
    expect(w.db.tables?.pendingSkip).toBeNull()
    expect(skipButton().disabled).toBe(false)
    expect(container?.querySelector(".ab-floors-skip")?.getAttribute("data-pressed")).toBeNull()
    w.down = null
    await click("SKIP TODAY")
    expect(w.db.tables?.pendingSkip).toBe(DAY0)
    expect(skipButton().disabled).toBe(true)
  })

  // Packets 13H and 13H1: HOLD TO MOVE UP, and the ride that follows it
  async function waiting(): Promise<Element> {
    await startedAt(DAY0)
    score(14, 100)
    goTo("2026-03-15")
    await mount()
    return document.querySelector(".ab-floors-upbtn")!
  }

  async function down(button: Element, ms: number): Promise<void> {
    await act(async () => {
      button.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 0 }))
      await vi.advanceTimersByTimeAsync(ms)
    })
  }

  // Packet 13H2: after a full hold the popup asks START TODAY or START TOMORROW; nothing is sent before one is pressed
  async function pick(label: string): Promise<void> {
    await act(async () => {
      Array.from(document.body.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === label)?.click()
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  async function holdAndPick(button: Element, label = "START TODAY"): Promise<void> {
    await down(button, HOLD_MS)
    await pick(label)
  }

  async function up(button: Element, ms = 0): Promise<void> {
    await act(async () => {
      button.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }))
      await vi.advanceTimersByTimeAsync(ms)
    })
  }

  async function floorOfDatabase(): Promise<number> {
    const loaded = await ports.load()
    return loaded?.state.attempts[loaded.state.attempts.length - 1]?.floor ?? 0
  }

  const carRows = () => all('[data-here="on"] .ab-floors-car[data-ride="on"]')

  it("does not move up on a short press", async () => {
    const button = await waiting()
    await down(button, 500)
    await up(button, 3000)
    expect(all(".ab-floors-upbtn")).toHaveLength(1)
    expect(text(".ab-floors-upline")).toBe("CHOOSE WHEN FLOOR 2 STARTS")
    expect(text(".ab-floors-toast")).toBe("")
    expect(await floorOfDatabase()).toBe(1)
  })

  it("does not move up when the hold is let go a moment before " + String(HOLD_MS) + " ms", async () => {
    const button = await waiting()
    await down(button, HOLD_MS - 1)
    await up(button, 5000)
    expect(all(".ab-floors-upbtn")).toHaveLength(1)
    expect(await floorOfDatabase()).toBe(1)
  })

  it("moves up once, after a full hold, and only in the database when it has said yes", async () => {
    const button = await waiting()
    const applies = w.db.applies
    await holdAndPick(button)
    await settle(0)
    expect(w.db.applies).toBe(applies + 1)
    expect(await floorOfDatabase()).toBe(2)
    await up(button, 10000)
    expect(w.db.applies).toBe(applies + 1)
    expect(all(".ab-floors-upbtn")).toHaveLength(0)
  })

  it("rides: the button says MOVING UP, the head still names the floor that is left, and the car rides on the new floor", async () => {
    const button = await waiting()
    await holdAndPick(button)
    await settle(0)
    expect(text(".ab-floors-upbtn")).toBe("MOVING UP")
    expect(container?.querySelector<HTMLButtonElement>(".ab-floors-upbtn")?.disabled).toBe(true)
    expect(text(".ab-floors-num")).toBe("01")
    expect(text(".ab-floors-name")).toBe("First step")
    expect(carRows()).toHaveLength(1)
    expect(carRows()[0]?.closest(".ab-floors-row")?.querySelector(".ab-floors-no")?.textContent).toBe("02")
    expect(text(".ab-floors-toast")).toBe("")
    expect(all(".ab-floors-skipbtn")).toHaveLength(0)
    await settle(RIDE_MS - 1)
    expect(text(".ab-floors-upbtn")).toBe("MOVING UP")
    expect(text(".ab-floors-toast")).toBe("")
  })

  it("then the number rolls from the old floor to the new one, the toast comes and the column shakes; the toast goes after " + String(TOAST_MS) + " ms", async () => {
    const button = await waiting()
    await holdAndPick(button)
    await settle(RIDE_MS)
    expect(all(".ab-floors-upbtn")).toHaveLength(0)
    expect(carRows()).toHaveLength(0)
    const rolled = Array.from(container?.querySelectorAll(".ab-floors-roll > span > span") ?? [])
    expect(rolled.map((e) => e.textContent)).toEqual(["01", "02"])
    expect(rolled[0]?.getAttribute("aria-hidden")).toBe("true")
    expect(text(".ab-floors-name")).toBe("Finding rhythm")
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
    expect(container?.querySelector(".ab-floors-toast")?.getAttribute("role")).toBe("status")
    expect(container?.querySelector(".ab-floors-col")?.getAttribute("data-shake")).toBe("on")
    expect(skipButtonOrNull()).not.toBeNull()
    await settle(TOAST_MS)
    expect(text(".ab-floors-toast")).toBe("")
    expect(container?.querySelector(".ab-floors-col")?.getAttribute("data-shake")).toBeNull()
    expect(all(".ab-floors-roll")).toHaveLength(0)
    expect(text(".ab-floors-num")).toBe("02")
  })

  function skipButtonOrNull(): HTMLButtonElement | null {
    return container?.querySelector<HTMLButtonElement>(".ab-floors-skipbtn") ?? null
  }

  it("with reduced motion there is no ride: the number, the toast and the new floor come at once", async () => {
    window.matchMedia = ((query: string) => ({ matches: query === STILL_QUERY, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
    try {
      const button = await waiting()
      await holdAndPick(button)
      await settle(0)
      expect(all(".ab-floors-upbtn")).toHaveLength(0)
      expect(carRows()).toHaveLength(0)
      expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
      expect(text(".ab-floors-name")).toBe("Finding rhythm")
    } finally {
      delete (window as { matchMedia?: unknown }).matchMedia
    }
  })

  it("closes an open floor when it moves up, so that every head has its full height", async () => {
    const button = await waiting()
    await act(async () => {
      container?.querySelector<HTMLButtonElement>('[data-here="on"] .ab-floors-tap')?.click()
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(all(".ab-floors-panel")).toHaveLength(1)
    await holdAndPick(button)
    await settle(0)
    expect(all(".ab-floors-panel")).toHaveLength(0)
    expect(container?.querySelector(".ab-floors-tower")?.getAttribute("data-open")).toBeNull()
  })

  it("keeps the button and shows no ride and no toast when the press is lost; the hold works again when the connection is back", async () => {
    const button = await waiting()
    w.down = new FloorsError("NO_CONNECTION")
    await holdAndPick(button)
    await settle(0)
    await up(button)
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
    expect(text(".ab-floors-upbtn")).toBe("HOLD TO MOVE UP")
    expect(carRows()).toHaveLength(0)
    expect(text(".ab-floors-toast")).toBe("")
    w.down = null
    expect(await floorOfDatabase()).toBe(1)
    const again = document.querySelector(".ab-floors-upbtn")!
    await holdAndPick(again)
    await settle(RIDE_MS)
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
    expect(await floorOfDatabase()).toBe(2)
  })

  it("does nothing, and keeps the ride, when the floor was moved up from another device first", async () => {
    const button = await waiting()
    expect((await pressMoveUpFrom(ports, 1)).kind).toBe("done")
    await holdAndPick(button)
    await settle(RIDE_MS * 2)
    expect(text(".ab-floors-toast")).toBe("")
    expect(carRows()).toHaveLength(0)
    expect(await floorOfDatabase()).toBe(2)
  })

  it("starts nothing when it is pressed again while the car is on its way (its hold would have ended the toast early)", async () => {
    const button = await waiting()
    await holdAndPick(button)
    await settle(0)
    const applies = w.db.applies
    await down(button, 0)
    await settle(RIDE_MS + HOLD_MS)
    expect(w.db.applies).toBe(applies)
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
  })

  it("moves up with the keyboard: Enter held for the full time, and a short Space press does nothing", async () => {
    const button = await waiting()
    // the browser must not turn a Space or Enter press into a click of its own: both ends of the press are taken over
    const space = [new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }), new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true })]
    await act(async () => {
      button.dispatchEvent(space[0] as KeyboardEvent)
      await vi.advanceTimersByTimeAsync(300)
      button.dispatchEvent(space[1] as KeyboardEvent)
      await vi.advanceTimersByTimeAsync(3000)
    })
    expect(space.map((e) => e.defaultPrevented)).toEqual([true, true])
    expect(all(".ab-floors-upbtn")).toHaveLength(1)
    expect(await floorOfDatabase()).toBe(1)
    await act(async () => {
      button.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }))
      await vi.advanceTimersByTimeAsync(1000)
      // the repeats that a held key sends do not start the hold again
      button.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", repeat: true, bubbles: true, cancelable: true }))
      await vi.advanceTimersByTimeAsync(HOLD_MS - 1000)
    })
    await pick("START TODAY")
    await settle(0)
    expect(await floorOfDatabase()).toBe(2)
  })

  it("a screen reader's press (a click with no pointer and no key) opens the popup at once", async () => {
    const button = await waiting()
    await act(async () => {
      ;(button as HTMLButtonElement).click()
      await vi.advanceTimersByTimeAsync(0)
    })
    await pick("START TODAY")
    expect(await floorOfDatabase()).toBe(2)
    await settle(RIDE_MS)
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
  })

  it("asks START TODAY or START TOMORROW after a full hold, and sends nothing before one is pressed (Packet 13H2)", async () => {
    const button = await waiting()
    const applies = w.db.applies
    await down(button, HOLD_MS)
    await settle(0)
    const labels = Array.from(document.body.querySelectorAll("button")).map((b) => b.textContent)
    expect(labels).toEqual(expect.arrayContaining(["START TODAY", "START TOMORROW", "CANCEL"]))
    expect(document.body.textContent).toContain("START FLOOR 2")
    await settle(5000)
    expect(w.db.applies).toBe(applies)
    expect(await floorOfDatabase()).toBe(1)
    expect(text(".ab-floors-upbtn")).toBe("HOLD TO MOVE UP")
  })

  it("moves nothing when the popup is cancelled, and the hold works again", async () => {
    const button = await waiting()
    await down(button, HOLD_MS)
    await pick("CANCEL")
    await settle(0)
    expect(await floorOfDatabase()).toBe(1)
    expect(Array.from(document.body.querySelectorAll("button")).some((b) => b.textContent === "START TODAY")).toBe(false)
    expect(all(".ab-floors-upbtn")).toHaveLength(1)
    await holdAndPick(button)
    await settle(RIDE_MS)
    expect(await floorOfDatabase()).toBe(2)
  })

  it("START TODAY: day 1 is today, as in Packet 13H1", async () => {
    const button = await waiting()
    await holdAndPick(button)
    await settle(RIDE_MS + 100)
    expect(text(".ab-floors-bar")).toContain("ATTEMPT 1 · DAY 1 OF")
    const loaded = await ports.load()
    expect(loaded?.state.attempts[loaded.state.attempts.length - 1]?.startedOn).toBe("2026-03-15")
  })

  it("START TOMORROW: the floor rides up, but it says STARTS TOMORROW, today has no score and no skip, and day 1 is the next date", async () => {
    const button = await waiting()
    await holdAndPick(button, "START TOMORROW")
    await settle(RIDE_MS)
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
    await settle(TOAST_MS)
    expect(await floorOfDatabase()).toBe(2)
    const loaded = await ports.load()
    expect(loaded?.state.attempts[loaded.state.attempts.length - 1]?.startedOn).toBe("2026-03-16")
    expect(text(".ab-floors-bar")).toContain("ATTEMPT 1 · STARTS TOMORROW")
    expect(text(".ab-floors-today")).toContain("STARTS TOMORROW")
    expect(all(".ab-floors-meter")).toHaveLength(0)
    expect(skipButtonOrNull()).toBeNull()
    expect(all('[data-here="on"] .ab-floors-win[data-kind="today"]')).toHaveLength(0)
  })

  it("keeps the times of floors.css and of the screen the same: the hold, the ride, and the reduced-motion rule", () => {
    const cssFile = readFileSync("src/floors.css", "utf8").replace(/\r\n/g, "\n")
    // F6 b: the hold is 1.4 s (a code constant, to be retuned in the real-phone test)
    expect(HOLD_MS).toBe(1400)
    expect(cssFile).toContain("--ab-floors-hold: " + String(HOLD_MS) + "ms;")
    expect(cssFile).toContain("animation: ab-floors-ride " + String(RIDE_MS) + "ms ")
    const still = cssFile.slice(cssFile.indexOf("@media (prefers-reduced-motion: reduce)"))
    for (const name of ['.ab-floors-car[data-ride="on"]', ".ab-floors-roll > span", ".ab-floors-toast:not(:empty)", '.ab-floors-col[data-shake="on"]']) expect(still).toContain(name)
  })
})

describe("FloorsScreen: the settings of a floor (Packet 13F)", () => {
  async function startedAt(day: string): Promise<void> {
    goTo(day)
    await startFloors(ports)
  }

  function rowOf(floor: number): Element {
    return all(".ab-floors-row")[7 - floor]
  }

  async function press(selector: string, floor: number): Promise<void> {
    await act(async () => {
      ;(rowOf(floor).querySelector(selector) as HTMLElement).click()
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  const openFloor = (floor: number) => press(".ab-floors-tap", floor)
  const pressGear = (floor: number) => press(".ab-floors-gear", floor)
  const pressSave = (floor: number) => press(".ab-floors-save", floor)

  function field(floor: number, key: "target" | "days" | "skips"): HTMLInputElement {
    const input = rowOf(floor).querySelector<HTMLInputElement>("#ab-floors-set-" + String(floor) + "-" + key)
    if (input === null) throw new Error("no field " + key)
    return input
  }

  async function type(floor: number, key: "target" | "days" | "skips", value: string): Promise<void> {
    const input = field(floor, key)
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
    await act(async () => {
      setter?.call(input, value)
      input.dispatchEvent(new Event("input", { bubbles: true }))
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  function saveShut(floor: number): boolean {
    return (rowOf(floor).querySelector(".ab-floors-save") as HTMLButtonElement).disabled
  }

  function facts(floor: number): string[] {
    return Array.from(rowOf(floor).querySelectorAll(".ab-floors-facts dd")).map((d) => d.textContent ?? "")
  }

  it("has a settings button only in the head of an opened floor, and no numbers to change until it is pressed", async () => {
    await startedAt(DAY0)
    await mount()
    expect(all(".ab-floors-gear")).toHaveLength(0)
    await openFloor(3)
    expect(all(".ab-floors-gear")).toHaveLength(1)
    const gear = rowOf(3).querySelector(".ab-floors-gear")
    expect(gear?.getAttribute("aria-label")).toBe("Settings of floor 3")
    expect(gear?.getAttribute("aria-expanded")).toBe("false")
    expect(all(".ab-floors-set")).toHaveLength(0)
    await pressGear(3)
    expect(gear?.getAttribute("aria-expanded")).toBe("true")
    expect(all(".ab-floors-set")).toHaveLength(1)
    await pressGear(3)
    expect(all(".ab-floors-set")).toHaveLength(0)
  })

  it("shows Target, Days and Skips with the saved numbers, the line under each and the note of the owner", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    const set = rowOf(3)
    expect(Array.from(set.querySelectorAll(".ab-floors-flabel")).map((l) => l.textContent)).toEqual(["Target", "Days", "Skips"])
    expect(["target", "days", "skips"].map((k) => field(3, k as "target").value)).toEqual(["120", "28", "2"])
    expect(Array.from(set.querySelectorAll(".ab-floors-fline")).map((l) => l.textContent)).toEqual([
      "Score a day needs to be a hit.",
      "Days to clear this floor.",
      "Skips per attempt. Not on the last day, not two in a row.",
    ])
    expect(set.querySelector(".ab-floors-note")?.textContent).toBe("Changes start with your next attempt.")
    for (const label of Array.from(set.querySelectorAll<HTMLLabelElement>(".ab-floors-flabel"))) expect(set.querySelector("#" + label.htmlFor)).not.toBeNull()
    expect(field(3, "days").getAttribute("aria-describedby")).toBe("ab-floors-set-3-days-line")
    expect(field(3, "days").inputMode).toBe("numeric")
  })

  it("closes the numbers when the floor is closed or another is opened, and starts again from the saved numbers", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    await type(3, "target", "150")
    expect(field(3, "target").value).toBe("150")
    await openFloor(3)
    expect(all(".ab-floors-set")).toHaveLength(0)
    await openFloor(3)
    expect(all(".ab-floors-set")).toHaveLength(0)
    await pressGear(3)
    expect(field(3, "target").value).toBe("120")
    await openFloor(5)
    expect(all(".ab-floors-set")).toHaveLength(0)
    expect(all(".ab-floors-gear")).toHaveLength(1)
  })

  it("keeps Save shut until a number really changes, drops what is not a digit, and marks a number that is not allowed", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    expect(saveShut(3)).toBe(true)
    await type(3, "target", "150")
    expect(saveShut(3)).toBe(false)
    await type(3, "target", "120")
    expect(saveShut(3)).toBe(true)
    await type(3, "target", "12a.5")
    expect(field(3, "target").value).toBe("125")
    for (const bad of ["0", "1441", ""]) {
      await type(3, "target", bad)
      expect(field(3, "target").getAttribute("aria-invalid"), "target " + bad).toBe("true")
      expect(field(3, "days").getAttribute("aria-invalid")).toBeNull()
      expect(saveShut(3)).toBe(true)
    }
    await type(3, "target", "120")
    await type(3, "skips", "28")
    expect(field(3, "skips").getAttribute("aria-invalid")).toBe("true")
    expect(field(3, "target").getAttribute("aria-invalid")).toBeNull()
    expect(saveShut(3)).toBe(true)
    await type(3, "skips", "27")
    expect(field(3, "skips").getAttribute("aria-invalid")).toBeNull()
    expect(saveShut(3)).toBe(false)
  })

  it("saves the three numbers for the next attempt: the attempt being climbed keeps its own, and the screen says it was saved", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(1)
    await pressGear(1)
    await type(1, "target", "80")
    await type(1, "days", "21")
    await type(1, "skips", "2")
    await pressSave(1)
    const tables = w.db.tables
    expect([tables?.settings[0].target, tables?.settings[0].days, tables?.settings[0].skips]).toEqual([80, 21, 2])
    expect([tables?.attempts[0].target, tables?.attempts[0].days, tables?.attempts[0].skips]).toEqual([60, 14, 1])
    expect(facts(1).slice(0, 2)).toEqual(["60", "14"])
    expect(rowOf(1).querySelectorAll(".ab-floors-day")).toHaveLength(14)
    expect(text(".ab-floors-set [role=status]")).toBe("Saved. Changes start with your next attempt.")
    expect(saveShut(1)).toBe(true)
    expect(rowOf(1).querySelector(".ab-floors-save")?.getAttribute("data-done")).toBe("on")
    expect(field(1, "target").value).toBe("80")
    await type(1, "target", "81")
    expect(text(".ab-floors-set [role=status]")).toBe("")
    expect(rowOf(1).querySelector(".ab-floors-save")?.getAttribute("data-done")).toBeNull()
  })

  it("gives a floor that is not reached its new numbers at once", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    await type(3, "days", "30")
    await type(3, "skips", "4")
    await pressSave(3)
    expect(facts(3).slice(0, 2)).toEqual(["120", "30"])
    expect(rowOf(3).querySelectorAll(".ab-floors-day")).toHaveLength(30)
    expect(Array.from(rowOf(3).querySelectorAll(".ab-floors-dot")).map((d) => d.getAttribute("data-on"))).toEqual(["on", "on", "on", "on"])
  })

  it("says in one line that it could not save, keeps the numbers that were typed, and saves nothing", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    await type(3, "target", "150")
    w.down = new FloorsError("NO_CONNECTION")
    await pressSave(3)
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
    expect(field(3, "target").value).toBe("150")
    expect(text(".ab-floors-set [role=status]")).toBe("")
    expect(rowOf(3).querySelector(".ab-floors-save")?.getAttribute("data-done")).toBeNull()
    expect(w.db.tables?.settings[2].target).toBe(120)
    w.down = null
    expect(saveShut(3)).toBe(false)
    await pressSave(3)
    expect(w.db.tables?.settings[2].target).toBe(150)
  })

  it("leaves SKIP TODAY as it was when a setting is saved", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(1)
    await pressGear(1)
    await type(1, "skips", "0")
    await pressSave(1)
    const button = container?.querySelector<HTMLButtonElement>(".ab-floors-skipbtn")
    expect(button?.disabled).toBe(false)
    expect(w.db.tables?.attempts[0].skips).toBe(1)
  })

  // ---- the minutes for a GOOD day (Day colour, 20 Dec 2026) ----
  const pressGoodSave = (floor: number) => press(".ab-floors-gsave", floor)

  function goodField(floor: number): HTMLInputElement {
    const input = rowOf(floor).querySelector<HTMLInputElement>("#ab-floors-set-" + String(floor) + "-good")
    if (input === null) throw new Error("no good field")
    return input
  }

  async function typeGood(floor: number, value: string): Promise<void> {
    const input = goodField(floor)
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
    await act(async () => {
      setter?.call(input, value)
      input.dispatchEvent(new Event("input", { bubbles: true }))
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  function goodSaveShut(floor: number): boolean {
    return (rowOf(floor).querySelector(".ab-floors-gsave") as HTMLButtonElement).disabled
  }

  it("shows Good day from under the three numbers: empty, with the number that empty stands for in grey, its line and its note, and the three fields as they were", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    const set = rowOf(3)
    expect(Array.from(set.querySelectorAll(".ab-floors-flabel")).map((l) => l.textContent)).toEqual(["Target", "Days", "Skips"])
    expect(set.querySelector(".ab-floors-glabel")?.textContent).toBe("Good day from")
    expect((set.querySelector(".ab-floors-glabel") as HTMLLabelElement).htmlFor).toBe("ab-floors-set-3-good")
    expect(goodField(3).value).toBe("")
    // the next floor has a target of 180
    expect(goodField(3).placeholder).toBe("180")
    expect(goodField(3).inputMode).toBe("numeric")
    expect(goodField(3).getAttribute("aria-describedby")).toBe("ab-floors-set-3-good-line")
    expect(set.querySelector(".ab-floors-gline")?.textContent).toBe("Minutes a day needs to count as good. Empty: the target of the next floor.")
    expect(set.querySelector(".ab-floors-gnote")?.textContent).toBe("Changes apply to every day of this floor at once.")
    expect(set.querySelector(".ab-floors-note")?.textContent).toBe("Changes start with your next attempt.")
    expect(goodSaveShut(3)).toBe(true)
  })

  it("says on the top floor that empty stands for its target plus 60", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(7)
    await pressGear(7)
    expect(goodField(7).placeholder).toBe("360")
  })

  it("saves the minutes with its own tick, for the whole floor at once, and leaves the version, the three numbers and the attempts alone", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(1)
    await pressGear(1)
    const before = JSON.stringify([w.db.tables?.version, w.db.tables?.attempts, w.db.tables?.settings.map((s) => [s.target, s.days, s.skips])])
    await typeGood(1, "100")
    expect(goodSaveShut(1)).toBe(false)
    await pressGoodSave(1)
    expect(w.db.tables?.settings[0].good_from).toBe(100)
    expect(JSON.stringify([w.db.tables?.version, w.db.tables?.attempts, w.db.tables?.settings.map((s) => [s.target, s.days, s.skips])])).toBe(before)
    expect(rowOf(1).querySelector(".ab-floors-gsave")?.getAttribute("data-done")).toBe("on")
    expect(rowOf(1).querySelector(".ab-floors-save")?.getAttribute("data-done")).toBeNull()
    expect(goodSaveShut(1)).toBe(true)
    expect(text(".ab-floors-set [role=status]")).toBe("Saved. Changes apply to every day of this floor at once.")
    expect(goodField(1).value).toBe("100")
    // typing again takes the tick and the line away
    await typeGood(1, "110")
    expect(rowOf(1).querySelector(".ab-floors-gsave")?.getAttribute("data-done")).toBeNull()
    expect(text(".ab-floors-set [role=status]")).toBe("")
  })

  it("empties the minutes with an empty field, and then shows the number that empty stands for again", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(1)
    await pressGear(1)
    await typeGood(1, "100")
    await pressGoodSave(1)
    await typeGood(1, "")
    expect(goodSaveShut(1)).toBe(false)
    await pressGoodSave(1)
    expect(w.db.tables?.settings[0].good_from).toBeNull()
    expect(goodField(1).value).toBe("")
    expect(goodField(1).placeholder).toBe("90")
    expect(goodSaveShut(1)).toBe(true)
  })

  it("keeps its tick shut for the number that is saved already, for a number outside 1 to 1440, and marks the field", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(1)
    await pressGear(1)
    expect(goodSaveShut(1)).toBe(true)
    for (const bad of ["0", "1441", "99999"]) {
      await typeGood(1, bad)
      expect(goodSaveShut(1), bad).toBe(true)
      expect(goodField(1).getAttribute("aria-invalid"), bad).toBe("true")
    }
    // letters and signs are not taken into the field at all
    await typeGood(1, "12a.5")
    expect(goodField(1).value).toBe("125")
    expect(goodField(1).getAttribute("aria-invalid")).toBeNull()
    await typeGood(1, "1440")
    expect(goodSaveShut(1)).toBe(false)
    expect(w.db.tables?.settings[0].good_from).toBeNull()
  })

  it("saves only the minutes when the three numbers were typed too, and the three keep their own tick", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    await type(3, "target", "150")
    await typeGood(3, "200")
    await pressGoodSave(3)
    expect(w.db.tables?.settings[2].good_from).toBe(200)
    expect(w.db.tables?.settings[2].target).toBe(120)
    expect(field(3, "target").value).toBe("150")
    expect(saveShut(3)).toBe(false)
    await pressSave(3)
    expect(w.db.tables?.settings[2].target).toBe(150)
    expect(w.db.tables?.settings[2].good_from).toBe(200)
  })

  it("says in one line that it could not save, keeps what was typed, and saves nothing", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    await typeGood(3, "200")
    w.down = new FloorsError("NO_CONNECTION")
    await pressGoodSave(3)
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
    expect(goodField(3).value).toBe("200")
    expect(text(".ab-floors-set [role=status]")).toBe("")
    expect(rowOf(3).querySelector(".ab-floors-gsave")?.getAttribute("data-done")).toBeNull()
    expect(w.db.tables?.settings[2].good_from).toBeNull()
    w.down = null
    expect(goodSaveShut(3)).toBe(false)
    await pressGoodSave(3)
    expect(w.db.tables?.settings[2].good_from).toBe(200)
  })

  it("starts the field again from the saved minutes every time the numbers are opened", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(2)
    await pressGear(2)
    await typeGood(2, "130")
    await pressGoodSave(2)
    await typeGood(2, "140")
    await pressGear(2)
    await pressGear(2)
    expect(goodField(2).value).toBe("130")
  })
})

describe("FloorsScreen: the away sheet (Packet 13G)", () => {
  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia
  })

  const sheet = () => document.body.querySelector<HTMLElement>(".ab-floors-away")
  const title = () => sheet()?.querySelector(".ab-floors-away-title")?.textContent ?? ""
  const rows = () => Array.from(sheet()?.querySelectorAll(".ab-floors-away-row") ?? [])
  // the date of a row and the word that a screen reader hears (the boards are hidden from it)
  const words = () => rows().map((r) => [r.querySelector(".ab-floors-away-date")?.textContent, r.querySelector(".sr-only")?.textContent])

  // Floors starts on DAY0, a hit there, and the app is opened again on the given day
  async function awayUntil(day: string): Promise<void> {
    goTo(DAY0)
    await startFloors(ports)
    w.scores[DAY0] = { minutes: 100, sessions: 1 }
    goTo(day)
    await mount()
  }

  async function pressOk(): Promise<void> {
    const ok = sheet()?.querySelector<HTMLButtonElement>(".ab-floors-away-ok")
    expect(ok?.textContent).toBe("OK")
    await act(async () => {
      ok?.click()
      await vi.advanceTimersByTimeAsync(500)
    })
  }

  function dialogDevice(matches: boolean): void {
    window.matchMedia = ((query: string) => ({ matches: query === AWAY_DIALOG_QUERY && matches, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
  }

  it("shows the dates and one row per closed day after a gap, as a sheet from the bottom", async () => {
    await awayUntil("2026-03-04")
    expect(title()).toBe("MAR 1 – MAR 3")
    expect(words()).toEqual([["MAR 1", "HIT"], ["MAR 2", "MISS"], ["MAR 3", "MISS"]])
    expect(rows().map((r) => r.getAttribute("data-status"))).toEqual(["hit", "miss", "miss"])
    expect(sheet()?.getAttribute("data-slot")).toBe("sheet-content")
    expect(sheet()?.getAttribute("data-side")).toBe("bottom")
    expect(sheet()?.querySelectorAll("button")).toHaveLength(1)
  })

  it("is a dialog on a laptop", async () => {
    dialogDevice(true)
    await awayUntil("2026-03-04")
    expect(sheet()?.getAttribute("data-slot")).toBe("dialog-content")
    expect(title()).toBe("MAR 1 – MAR 3")
  })

  it("is not there after one ordinary day, or on the day Floors starts", async () => {
    await awayUntil("2026-03-02")
    expect(sheet()).toBeNull()
  })

  it("shows one date for one missed day", async () => {
    goTo(DAY0)
    await startFloors(ports)
    goTo("2026-03-02")
    await mount()
    expect(title()).toBe("MAR 1")
    expect(words()).toEqual([["MAR 1", "MISS"]])
  })

  it("closes with OK and does not come back when the page is looked at again", async () => {
    await awayUntil("2026-03-04")
    await pressOk()
    expect(sheet()).toBeNull()
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(sheet()).toBeNull()
    expect(all(".ab-floors-row")).toHaveLength(7)
  })

  it("closes with Escape, and not with a touch beside it", async () => {
    await awayUntil("2026-03-04")
    await act(async () => {
      const overlay = document.body.querySelector<HTMLElement>('[data-slot="sheet-overlay"]')
      overlay?.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }))
      overlay?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
      overlay?.click()
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(sheet()).not.toBeNull()
    await act(async () => {
      sheet()?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(sheet()).toBeNull()
  })

  it("keeps the unread days when midnight closes another day under it", async () => {
    await awayUntil("2026-03-04")
    w.scores["2026-03-04"] = { minutes: 100, sessions: 1 }
    goTo("2026-03-05")
    await settle(60000)
    expect(words().map((r) => r[0])).toEqual(["MAR 1", "MAR 2", "MAR 3", "MAR 4"])
    expect(title()).toBe("MAR 1 – MAR 4")
  })

  it("flips only the first rows of a long gap; the others stand at their word at once", async () => {
    goTo(DAY0)
    await startFloors(ports)
    goTo("2026-03-21")
    await mount()
    expect(rows()).toHaveLength(20)
    const shown = (row: Element) => Array.from(row.querySelectorAll(".split-flap-text__half--bottom")).map((e) => e.textContent?.trim()).join("")
    expect(shown(rows()[AWAY_FLIPPING] as Element)).toBe("MISS")
    expect(shown(rows()[0] as Element)).not.toBe("MISS")
    await settle(3000)
    expect(shown(rows()[0] as Element)).toBe("MISS")
  })
})
