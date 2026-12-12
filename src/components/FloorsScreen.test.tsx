// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The real database client is never made: no test calls the network. The database is the stand-in of floorsFakeDb.ts.
vi.mock("@/lib/supabase", () => ({ supabase: null }))

import FloorsScreen, { LIVE_SCORE_MS } from "./FloorsScreen"
import { FloorsError } from "@/lib/floorsApi"
import { fakePorts, newWorld, type FakeWorld } from "@/lib/floorsFakeDb"
import { pressMoveUpFrom, pressSkipToday, startFloors, type FloorsPorts } from "@/lib/floorsSync"

// The tests of src/components/FloorsScreen.tsx (Packet 13D, and a floor that opens in place: Packet 13E). The state is made by the real rules behind a fake database.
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
