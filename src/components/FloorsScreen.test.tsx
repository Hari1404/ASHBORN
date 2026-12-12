// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The real database client is never made: no test calls the network. The database is the stand-in of floorsFakeDb.ts.
vi.mock("@/lib/supabase", () => ({ supabase: null }))

import FloorsScreen, { LIVE_SCORE_MS } from "./FloorsScreen"
import { FloorsError } from "@/lib/floorsApi"
import { fakePorts, newWorld, type FakeWorld } from "@/lib/floorsFakeDb"
import { startFloors, type FloorsPorts } from "@/lib/floorsSync"

// The tests of src/components/FloorsScreen.tsx (Packet 13D). The state is made by the real rules behind a fake database.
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
    expect(container?.querySelector('[data-here="on"]')?.getAttribute("aria-label")).toBe("Floor 1, First step, you are here, 0 of 14 days")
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
