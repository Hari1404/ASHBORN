// @vitest-environment jsdom
/// <reference types="node" />
import { readFileSync } from "node:fs"
import { act, createElement, useState } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The live state of the panel (the hook useOath) is replaced by a view that each test fills in, so this file only tests what the panel draws and what its buttons call (the hook is tested in useOath.test.tsx).
const hook = vi.hoisted(() => ({ view: null as unknown, open: null as unknown }))
vi.mock("@/lib/useOath", () => ({
  useOath: (open: boolean) => {
    hook.open = open
    return hook.view
  },
}))

// The lite level is read from the browser when the file is imported, so it is replaced by a fixed level that a test can change.
const lite = vi.hoisted(() => ({ level: 0 }))
vi.mock("@/lib/lite", () => ({
  get LITE_LEVEL() {
    return lite.level
  },
}))

import OathPanel, { FADE_IN_MS, FADE_OUT_MS, GROW_MS, SHRINK_MS, type OathPhase } from "./OathPanel"
import { OATH_SETTINGS_DEFAULTS, type OathSettings } from "@/lib/oathMaths"
import { BOTTLE_STAGGER_MS } from "@/lib/oathView"

// AB:OATH.TESTS:START
// The css files are read as plain text from the project root, where npm test runs.
const oathCss = readFileSync("src/oath.css", "utf8").replace(/\r\n/g, "\n")
const timerCss = readFileSync("src/timer.css", "utf8").replace(/\r\n/g, "\n")
const panelSource = readFileSync("src/components/OathPanel.tsx", "utf8").replace(/\r\n/g, "\n")

// The marker lines of a tagged part of the css are written in two pieces here, so that the tag checker does not take them for markers of this test file.
function marker(part: string, edge: "START" | "END"): string {
  return "/* A" + "B:" + part + ":" + edge + " */"
}

function block(css: string, part: string): string {
  const start = css.indexOf(marker(part, "START"))
  const end = css.indexOf(marker(part, "END"))
  if (start < 0 || end < start) throw new Error("tagged part not found in the css: " + part)
  return css.slice(start, end)
}

const withoutComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, "")

// The value of a property in the last rule whose selector list holds exactly this selector (the css is read as plain rules, the media block of reduced motion included).
function decl(css: string, selector: string, property: string): string | null {
  let found: string | null = null
  for (const rule of withoutComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = rule[1].split(",").map((part) => part.trim())
    if (!selectors.includes(selector)) continue
    const hit = new RegExp("(?:^|[;\\s])" + property + "\\s*:\\s*([^;]+)").exec(rule[2])
    if (hit) found = hit[1].trim()
  }
  return found
}

type View = {
  link: "loading" | "online" | "offline" | "problem"
  problem: string
  loaded: boolean
  running: boolean
  seconds: number
  bestSeconds: number | null
  outsideUntilMs: number | null
  serverNowMs: number | null
  counters: { water: number; sleepHalfHours: number | null; face: number; bathed: boolean } | null
  sleepDay: string | null
  canEdit: boolean
  settings: OathSettings
  settingsSaved: boolean
  tapWater: ReturnType<typeof vi.fn>
  moveSleep: ReturnType<typeof vi.fn>
  moveFace: ReturnType<typeof vi.fn>
  setBathed: ReturnType<typeof vi.fn>
  saveSettings: ReturnType<typeof vi.fn>
  resetSettings: ReturnType<typeof vi.fn>
  drinkWater: ReturnType<typeof vi.fn>
  adoptRun: ReturnType<typeof vi.fn>
  reload: ReturnType<typeof vi.fn>
}

function makeView(over: Partial<View> = {}): View {
  return {
    link: "online",
    problem: "",
    loaded: true,
    running: false,
    seconds: 0,
    bestSeconds: null,
    outsideUntilMs: null,
    serverNowMs: Date.parse("2026-12-14T10:00:00Z"),
    counters: { water: 0, sleepHalfHours: null, face: 0, bathed: false },
    sleepDay: "2026-12-13",
    canEdit: true,
    settings: OATH_SETTINGS_DEFAULTS,
    settingsSaved: false,
    tapWater: vi.fn(),
    moveSleep: vi.fn(),
    moveFace: vi.fn(),
    setBathed: vi.fn(),
    saveSettings: vi.fn(),
    resetSettings: vi.fn(),
    drinkWater: vi.fn(),
    adoptRun: vi.fn(),
    reload: vi.fn(),
    ...over,
  }
}

let root: Root | null = null
let container: HTMLElement | null = null
let phases: string[] = []

type Extra = { blocked?: boolean }

// The screen keeps the phase; this stand-in does the same and writes down every phase the panel asks for.
function Harness({ start, extra }: { start: OathPhase; extra: Extra }) {
  const [phase, setPhase] = useState<OathPhase>(start)
  return createElement(OathPanel, {
    phase,
    onPhase: (next: OathPhase) => {
      phases.push(next)
      setPhase(next)
    },
    ...extra,
  })
}

function show(over: Partial<View> = {}, start: OathPhase = "closed", extra: Extra = {}): View {
  const view = makeView(over)
  hook.view = view
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  act(() => root?.render(createElement(Harness, { start, extra })))
  return view
}

function q(selector: string): HTMLElement {
  const found = container?.querySelector<HTMLElement>(selector) ?? null
  if (found === null) throw new Error("not found: " + selector)
  return found
}

function has(selector: string): boolean {
  return (container?.querySelector(selector) ?? null) !== null
}

function byLabel(label: string): HTMLButtonElement {
  return q('[aria-label="' + label + '"]') as HTMLButtonElement
}

function press(element: HTMLElement) {
  act(() => element.click())
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  phases = []
  lite.level = 0
  hook.open = null
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.restoreAllMocks()
  delete (HTMLElement.prototype as { animate?: unknown }).animate
  vi.unstubAllGlobals()
})

describe("OathPanel: the icon", () => {
  it("is a button with a name, closed at first, and the panel is not there", () => {
    show()
    const icon = q(".ab-oath-icon")
    expect(icon.tagName).toBe("BUTTON")
    expect(icon.getAttribute("aria-label")).toBe("Open The Oath")
    expect(icon.getAttribute("aria-haspopup")).toBe("dialog")
    expect(icon.getAttribute("aria-expanded")).toBe("false")
    expect(has(".ab-oath")).toBe(false)
    expect(hook.open).toBe(false)
  })

  it("says The Oath in its label while nothing is kept, and how long once an oath is kept, and is lit", () => {
    show()
    expect(q(".ab-oath-icon").getAttribute("data-tip")).toBe("The Oath")
    expect(q(".ab-oath-icon").hasAttribute("data-on")).toBe(false)
    show({ running: true, seconds: 2 * 86400 + 5 })
    expect(q(".ab-oath-icon").getAttribute("data-tip")).toBe("Oath kept 2 days")
    expect(q(".ab-oath-icon").getAttribute("data-on")).toBe("true")
  })

  it("asks to open on a tap, and does nothing on a tap while the panel is already there", () => {
    show()
    press(q(".ab-oath-icon"))
    expect(phases[0]).toBe("opening")
    phases = []
    show({}, "open")
    press(q(".ab-oath-icon"))
    expect(phases).toEqual([])
  })

  it("takes no tap or focus while the stop alert is open", () => {
    show({}, "closed", { blocked: true })
    expect(q(".ab-oath-icon").hasAttribute("inert")).toBe(true)
    show({}, "closed", { blocked: false })
    expect(q(".ab-oath-icon").hasAttribute("inert")).toBe(false)
  })
})

describe("OathPanel: the panel", () => {
  it("is a modal dialog with a name and a close button, and the hook knows that it is open", () => {
    show({}, "open")
    const dialog = q(".ab-oath")
    expect(dialog.getAttribute("role")).toBe("dialog")
    expect(dialog.getAttribute("aria-modal")).toBe("true")
    expect(dialog.getAttribute("aria-label")).toBe("The Oath")
    expect(byLabel("Close The Oath").tagName).toBe("BUTTON")
    expect(q(".ab-oath-icon").getAttribute("aria-expanded")).toBe("true")
    expect(hook.open).toBe(true)
  })

  it("shows the title, the status line, the stopwatch and the oath text", () => {
    show({ running: true, seconds: 3661 }, "open")
    expect(q(".ab-oath-title").textContent).toBe("The Oath")
    expect(q(".ab-oath-status").textContent).toBe("Kept for 1 hour")
    expect(q(".ab-oath-sw").getAttribute("role")).toBe("timer")
    expect(q(".ab-oath-sw").textContent).toBe("00:01:01:01")
    expect(q(".ab-oath-text").textContent).toBe("I take this oath for my own wellbeing. I will not go back to who I was.")
    expect(q(".ab-oath").getAttribute("data-taken")).toBe("true")
  })

  it("says Not taken yet, the best run, Reading... and Not read in the line under the title", () => {
    show({}, "open")
    expect(q(".ab-oath-status").textContent).toBe("Not taken yet")
    show({ bestSeconds: 183600 }, "open")
    expect(q(".ab-oath-status").textContent).toBe("Not taken. Best run: 2 days 3 hours")
    show({ loaded: false, link: "loading", counters: null }, "open")
    expect(q(".ab-oath-status").textContent).toBe("Reading\u2026")
    show({ loaded: false, link: "offline", counters: null }, "open")
    expect(q(".ab-oath-status").textContent).toBe("Not read")
    expect(q(".ab-oath").hasAttribute("data-taken")).toBe(false)
  })

  it("draws 00:00:00:00 without an oath, shows the days of a kept oath and keeps counting days into the hundreds", () => {
    show({}, "open")
    expect(q(".ab-oath-sw").textContent).toBe("00:00:00:00")
    show({ running: true, seconds: 2 * 86400 + 3 * 3600 + 4 * 60 + 5 }, "open")
    expect(q(".ab-oath-sw").textContent).toBe("02:03:04:05")
    show({ running: true, seconds: 100 * 86400 + 5 }, "open")
    expect(q(".ab-oath-sw").textContent).toBe("100:00:00:05")
    show({ running: true, seconds: 365 * 86400 + 23 * 3600 + 59 * 60 + 59 }, "open")
    expect(q(".ab-oath-sw").textContent).toBe("365:23:59:59")
  })

  it("tells the css how wide the clock is (5.8 em with two digits of days, 6.4 em with three), and the css shrinks the digits to the room of the screen", () => {
    show({ running: true, seconds: 86400 }, "open")
    expect(q(".ab-oath-sw").getAttribute("style")).toContain("--ab-oath-sw-em: 5.8")
    show({ running: true, seconds: 100 * 86400 }, "open")
    expect(q(".ab-oath-sw").getAttribute("style")).toContain("--ab-oath-sw-em: 6.4")
    const size = decl(oathCss, ".ab-oath-sw", "font-size") ?? ""
    expect(size).toContain("60px")
    expect(size).toContain("var(--ab-oath-sw-em)")
    expect(size).toContain("100vw")
  })

  it("keeps the seconds in their own box when the days grow a digit longer (the key of a digit counts from the right)", () => {
    show({ running: true, seconds: 99 * 86400 + 59 }, "open")
    const before = Array.from(document.querySelectorAll(".ab-oath-dg")).map((box) => box.textContent).join("")
    expect(before).toBe("99:00:00:59")
    expect(panelSource).toContain("key={digits.length - index + digit}")
  })

  it("draws every digit in its own fixed width box and the colons in a narrower one", () => {
    show({ running: true, seconds: 61 }, "open")
    const boxes = Array.from(document.querySelectorAll(".ab-oath-dg"))
    expect(boxes.map((box) => box.textContent).join("")).toBe("00:00:01:01")
    expect(boxes.filter((box) => box.hasAttribute("data-colon")).length).toBe(3)
  })

  it("has no switch that turns the digit rolls on when the opening ends (they would all roll again in the middle of the reveal)", () => {
    show({ running: true, seconds: 61 }, "open")
    expect(has("[data-roll]")).toBe(false)
    expect(panelSource).not.toContain("data-roll")
    expect(oathCss).not.toContain("data-roll")
  })
})

describe("OathPanel: W, S and F", () => {
  it("shows the water in ml, three bottles with their levels, and the full ones lit", () => {
    show({ counters: { water: 5, sleepHalfHours: null, face: 0, bathed: false } }, "open")
    expect(q(".ab-oath-rs").textContent).toBe("1000 ml")
    expect(byLabel("Bottle 1, 800 of 800 ml").getAttribute("data-full")).toBe("true")
    expect(byLabel("Bottle 2, 200 of 800 ml").hasAttribute("data-full")).toBe(false)
    expect(byLabel("Bottle 3, 0 of 800 ml").hasAttribute("data-full")).toBe(false)
    const levels = Array.from(document.querySelectorAll<HTMLElement>(".ab-oath-wf")).map((rect) => rect.style.transform)
    expect(levels).toEqual(["translateY(0px)", "translateY(24.75px)", "translateY(35px)"])
    expect(q(".ab-oath-bts").getAttribute("role")).toBe("group")
  })

  it("names the size of the bottles while nothing was drunk", () => {
    show({}, "open")
    expect(q(".ab-oath-rs").textContent).toBe("800 ml bottles")
  })

  it("hands the number of the bottle to the hook on a tap", () => {
    const view = show({}, "open")
    press(byLabel("Bottle 3, 0 of 800 ml"))
    expect(view.tapWater).toHaveBeenCalledWith(3)
    press(byLabel("Bottle 1, 0 of 800 ml"))
    expect(view.tapWater).toHaveBeenLastCalledWith(1)
  })

  it("staggers bottles that change together by 90 ms: the third bottle from empty fills the first one first", () => {
    show({}, "open")
    press(byLabel("Bottle 3, 0 of 800 ml"))
    const delays = Array.from(document.querySelectorAll<HTMLElement>(".ab-oath-bt")).map((bottle) => bottle.style.getPropertyValue("--ab-oath-delay"))
    expect(delays).toEqual(["0ms", BOTTLE_STAGGER_MS + "ms", 2 * BOTTLE_STAGGER_MS + "ms"])
  })

  it("shows sleep as hours with a bar, and Not set before the first tap", () => {
    show({}, "open")
    expect(q(".ab-oath-v").textContent).toBe("Not set")
    expect(q(".ab-oath-barfill").style.width).toBe("0%")
    show({ counters: { water: 0, sleepHalfHours: 15, face: 3, bathed: false } }, "open")
    const values = Array.from(document.querySelectorAll(".ab-oath-v")).map((v) => v.textContent)
    expect(values).toEqual(["7.5 h", "3"])
    expect(q(".ab-oath-barfill").style.width).toBe("63%")
  })

  it("says which day each counter is for: water and face are of today, sleep is of yesterday with its date", () => {
    show({ counters: { water: 0, sleepHalfHours: 12, face: 1, bathed: false } }, "open")
    const lines = Array.from(document.querySelectorAll(".ab-oath-rs")).map((line) => line.textContent)
    expect(lines).toEqual(["800 ml bottles", "yesterday, 13 Dec", "times today"])
    show({ sleepDay: null }, "open")
    expect(Array.from(document.querySelectorAll(".ab-oath-rs")).map((line) => line.textContent)[1]).toBe("yesterday")
  })

  it("moves sleep and the face count by the buttons, and tells the hook which way", () => {
    const view = show({ counters: { water: 0, sleepHalfHours: 14, face: 2, bathed: false } }, "open")
    press(byLabel("More sleep"))
    press(byLabel("Less sleep"))
    expect(view.moveSleep.mock.calls).toEqual([[1], [-1]])
    press(byLabel("One more"))
    press(byLabel("One less"))
    expect(view.moveFace.mock.calls).toEqual([[1], [-1]])
  })

  it("rolls a changed number the way it moved", () => {
    show({ counters: { water: 0, sleepHalfHours: 14, face: 2, bathed: false } }, "open")
    press(byLabel("One more"))
    expect(document.querySelectorAll(".ab-oath-v")[1].getAttribute("data-dir")).toBe("up")
    press(byLabel("One less"))
    expect(document.querySelectorAll(".ab-oath-v")[1].getAttribute("data-dir")).toBe("down")
  })

  it("shuts the button at the end of a counter: S at 0 and at 14 hours, F at 0 and at 30", () => {
    show({ counters: { water: 0, sleepHalfHours: 0, face: 0, bathed: false } }, "open")
    expect(byLabel("Less sleep").disabled).toBe(true)
    expect(byLabel("More sleep").disabled).toBe(false)
    expect(byLabel("One less").disabled).toBe(true)
    expect(byLabel("One more").disabled).toBe(false)
    show({ counters: { water: 0, sleepHalfHours: 28, face: 30, bathed: false } }, "open")
    expect(byLabel("Less sleep").disabled).toBe(false)
    expect(byLabel("More sleep").disabled).toBe(true)
    expect(byLabel("One less").disabled).toBe(false)
    expect(byLabel("One more").disabled).toBe(true)
  })

  it("keeps both buttons of sleep open while it is not set (the first tap sets 7 hours)", () => {
    show({}, "open")
    expect(byLabel("Less sleep").disabled).toBe(false)
    expect(byLabel("More sleep").disabled).toBe(false)
  })

  it("shuts every counter while the hook says that nothing can be edited (no connection, nothing read yet)", () => {
    show({ canEdit: false, link: "offline", problem: "No connection. Waiting to reconnect." }, "open")
    expect(byLabel("Bottle 1, 0 of 800 ml").disabled).toBe(true)
    expect(byLabel("Bottle 2, 0 of 800 ml").disabled).toBe(true)
    expect(byLabel("Bottle 3, 0 of 800 ml").disabled).toBe(true)
    for (const label of ["Less sleep", "More sleep", "One less", "One more"]) expect(byLabel(label).disabled).toBe(true)
  })
})

describe("OathPanel: the bath on the Face washes row", () => {
  it("puts the held label in place of the plain label, with the plus and minus of the face count beside it", () => {
    show({ counters: { water: 0, sleepHalfHours: 14, face: 2, bathed: false } }, "open")
    const row = q(".ab-oath-bath").parentElement as HTMLElement
    expect(row.classList.contains("ab-oath-row")).toBe(true)
    expect(q(".ab-oath-bath .ab-oath-rn").textContent).toBe("Face washes")
    expect(row.querySelector(".ab-oath-stp")).not.toBeNull()
    expect(row.querySelector('.ab-oath-stp [aria-label="One more"]')).not.toBeNull()
    expect(row.querySelector('.ab-oath-stp [aria-label="One less"]')).not.toBeNull()
    expect(row.querySelectorAll(".ab-oath-v")[0].textContent).toBe("2")
    // the plus and minus are outside the held label (the fill never runs under them)
    expect(q(".ab-oath-bath").querySelector(".ab-oath-stp")).toBeNull()
  })

  it("says bathed today under the words once the day is marked, and times today before", () => {
    show({}, "open")
    expect(q(".ab-oath-bhold .ab-oath-rs").textContent).toBe("times today")
    expect(q(".ab-oath-bhold").getAttribute("aria-pressed")).toBe("false")
    show({ counters: { water: 0, sleepHalfHours: null, face: 0, bathed: true } }, "open")
    expect(q(".ab-oath-bhold .ab-oath-rs").textContent).toBe("bathed today")
    expect(q(".ab-oath-bhold").getAttribute("aria-pressed")).toBe("true")
  })

  it("takes the hold time from the settings of the hook (3 s at the start, 4 s and 2 s when the owner changed it)", () => {
    show({}, "open")
    expect(q(".ab-oath-bath").style.getPropertyValue("--ab-oath-hold")).toBe("3000ms")
    show({ settings: { ...OATH_SETTINGS_DEFAULTS, bathHoldSeconds: 4 }, settingsSaved: true }, "open")
    expect(q(".ab-oath-bath").style.getPropertyValue("--ab-oath-hold")).toBe("4000ms")
    show({ settings: { ...OATH_SETTINGS_DEFAULTS, bathHoldSeconds: 2 }, settingsSaved: true }, "open")
    expect(q(".ab-oath-bath").style.getPropertyValue("--ab-oath-hold")).toBe("2000ms")
  })

  it("hands a whole hold to the hook as setBathed, both ways, and moves no face count", () => {
    vi.useFakeTimers()
    try {
      const view = show({ counters: { water: 0, sleepHalfHours: 14, face: 2, bathed: false } }, "open")
      act(() => {
        q(".ab-oath-bhold").dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 0 }))
      })
      act(() => {
        vi.advanceTimersByTime(2999)
      })
      expect(view.setBathed).not.toHaveBeenCalled()
      act(() => {
        vi.advanceTimersByTime(1)
      })
      expect(view.setBathed.mock.calls).toEqual([[true]])
      expect(view.moveFace).not.toHaveBeenCalled()
      const again = show({ counters: { water: 0, sleepHalfHours: 14, face: 2, bathed: true } }, "open")
      act(() => {
        q(".ab-oath-bhold").dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 0 }))
      })
      act(() => {
        vi.advanceTimersByTime(3000)
      })
      expect(again.setBathed.mock.calls).toEqual([[false]])
      expect(document.querySelectorAll(".ab-oath-v")[1].textContent).toBe("2")
    } finally {
      vi.useRealTimers()
    }
  })

  it("lets a screen reader's press mark and unmark the day, and leaves the face count as it is", () => {
    const view = show({ counters: { water: 0, sleepHalfHours: 14, face: 2, bathed: false } }, "open")
    press(q(".ab-oath-bhold"))
    expect(view.setBathed.mock.calls).toEqual([[true]])
    const marked = show({ counters: { water: 0, sleepHalfHours: 14, face: 2, bathed: true } }, "open")
    press(q(".ab-oath-bhold"))
    expect(marked.setBathed.mock.calls).toEqual([[false]])
    expect(view.moveFace).not.toHaveBeenCalled()
    expect(marked.moveFace).not.toHaveBeenCalled()
    expect(document.querySelectorAll(".ab-oath-v")[1].textContent).toBe("2")
  })

  it("shuts the held label with the other counters while nothing can be edited", () => {
    show({ canEdit: false, link: "offline", problem: "No connection. Waiting to reconnect." }, "open")
    expect((q(".ab-oath-bhold") as HTMLButtonElement).disabled).toBe(true)
    expect(q(".ab-oath-bath").getAttribute("data-shut")).toBe("on")
    show({}, "open")
    expect((q(".ab-oath-bhold") as HTMLButtonElement).disabled).toBe(false)
  })

  it("takes a panel with no counters read yet as not bathed, and shut", () => {
    const view = show({ counters: null, canEdit: false, loaded: false, link: "loading" }, "open")
    expect(q(".ab-oath-bhold").getAttribute("aria-pressed")).toBe("false")
    expect(q(".ab-oath-bhold .ab-oath-rs").textContent).toBe("times today")
    expect((q(".ab-oath-bhold") as HTMLButtonElement).disabled).toBe(true)
    press(q(".ab-oath-bhold"))
    expect(view.setBathed).not.toHaveBeenCalled()
  })
})

describe("OathPanel: Start the oath and Break my oath", () => {
  const buttons = () => ({ start: q('[data-kind="start"]') as HTMLButtonElement, brk: q('[data-kind="break"]') as HTMLButtonElement })

  it("keeps both shut before the first reading and while there is no connection", () => {
    show({ loaded: false, link: "loading", counters: null, canEdit: false }, "open")
    expect(buttons().start.disabled).toBe(true)
    expect(buttons().brk.disabled).toBe(true)
    show({ link: "offline", running: true, canEdit: false }, "open")
    expect(buttons().start.disabled).toBe(true)
    expect(buttons().brk.disabled).toBe(true)
  })

  it("opens Start the oath while no oath is kept, shuts Break my oath, and a tap shows the pledge in place of W, S and F", () => {
    show({}, "open")
    expect(buttons().start.textContent).toBe("Start the oath")
    expect(buttons().start.disabled).toBe(false)
    expect(buttons().brk.disabled).toBe(true)
    expect(q(".ab-oath-hint").textContent).toBe("You confirm a pledge first. Nothing starts until you say yes.")
    press(buttons().start)
    expect(has(".ab-oath-home")).toBe(false)
    expect(q(".ab-oath-flow").getAttribute("data-step")).toBe("pledge")
    expect(has(".ab-oath-sw")).toBe(true)
  })

  it("turns Start the oath into Oath running while an oath is kept, and opens Break my oath", () => {
    show({ running: true, seconds: 30 }, "open")
    expect(buttons().start.textContent).toBe("Oath running")
    expect(buttons().start.disabled).toBe(true)
    expect(buttons().brk.disabled).toBe(false)
    expect(q(".ab-oath-hint").textContent).toBe("The clock never stops while the oath is kept.")
  })

  it("shows how much of the hour outside is left, then for three hours that the urge was got through, and nothing without an oath", () => {
    const now = Date.parse("2026-12-14T10:00:00Z")
    show({ running: true, seconds: 100, outsideUntilMs: now + 59 * 60000 + 7000 }, "open")
    expect(q(".ab-oath-out").textContent).toBe("Outside hour: 59:07 left")
    show({ running: true, seconds: 100, outsideUntilMs: now - 1000 }, "open")
    expect(q(".ab-oath-out").textContent).toBe("You got through the urge. That was the hard part.")
    show({ running: true, seconds: 100, outsideUntilMs: now - 3 * 3600000 }, "open")
    expect(has(".ab-oath-out")).toBe(false)
    show({ running: false, outsideUntilMs: now + 1000 }, "open")
    expect(has(".ab-oath-out")).toBe(false)
  })
})

describe("OathPanel: problems", () => {
  it("shows the words of a lost connection and no Try again button", () => {
    show({ link: "offline", problem: "No connection. Waiting to reconnect.", canEdit: false }, "open")
    expect(q(".ab-oath-note").textContent).toBe("No connection. Waiting to reconnect.")
    expect(has(".ab-oath-retry")).toBe(false)
  })

  it("shows the words of a problem and a Try again button that reads again", () => {
    const view = show({ link: "problem", problem: "The answer could not be read.", canEdit: false }, "open")
    expect(q(".ab-oath-note").textContent).toBe("The answer could not be read.")
    press(q(".ab-oath-retry"))
    expect(view.reload).toHaveBeenCalledTimes(1)
  })

  it("keeps the line (and its height) empty when everything is well", () => {
    show({}, "open")
    expect(q(".ab-oath-note").textContent).toBe("")
    expect(q(".ab-oath-note").getAttribute("role")).toBe("status")
  })
})

describe("OathPanel: opening and closing", () => {
  // A stand-in for the animation of the browser, which jsdom does not have: it records what it was given and finishes when the test says so.
  function stubAnimate() {
    const animation = { onfinish: null as null | (() => void), cancel: vi.fn() }
    const animate = vi.fn((_frames: Keyframe[], _options: KeyframeAnimationOptions) => animation)
    ;(HTMLElement.prototype as unknown as { animate: unknown }).animate = animate
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const icon = this.classList.contains("ab-oath-icon")
      return (icon ? { left: 18, top: 13, width: 44, height: 44 } : { left: 0, top: 0, width: 400, height: 800 }) as DOMRect
    })
    return { animation, animate }
  }

  function stubReducedMotion(reduce: boolean) {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query.includes("prefers-reduced-motion"), media: query, addEventListener() {}, removeEventListener() {} }))
  }

  it("opens at once when the browser cannot animate: opening, then open", () => {
    show()
    press(q(".ab-oath-icon"))
    expect(phases).toEqual(["opening", "open"])
    expect(has(".ab-oath")).toBe(true)
  })

  it("grows out of the middle of the icon as a circle over 680 ms, and is open when that ends", () => {
    const { animation, animate } = stubAnimate()
    stubReducedMotion(false)
    show()
    press(q(".ab-oath-icon"))
    expect(phases).toEqual(["opening"])
    expect(animate).toHaveBeenCalledTimes(1)
    const [frames, options] = animate.mock.calls[0]
    const radius = Math.hypot(Math.max(40, 400 - 40), Math.max(35, 800 - 35)) + 24
    expect(frames).toEqual([{ clipPath: "circle(18px at 40px 35px)" }, { clipPath: "circle(" + radius + "px at 40px 35px)" }])
    expect(options.duration).toBe(GROW_MS)
    expect(GROW_MS).toBe(680)
    act(() => animation.onfinish?.())
    expect(phases).toEqual(["opening", "open"])
  })

  it("shrinks back into the icon over 480 ms, keeps the end of the shrink, and is closed when that ends", () => {
    const { animation, animate } = stubAnimate()
    stubReducedMotion(false)
    show({}, "open")
    press(byLabel("Close The Oath"))
    expect(phases).toEqual(["closing"])
    const [frames, options] = animate.mock.calls[0]
    const radius = Math.hypot(Math.max(40, 400 - 40), Math.max(35, 800 - 35)) + 24
    expect(frames).toEqual([{ clipPath: "circle(" + radius + "px at 40px 35px)" }, { clipPath: "circle(18px at 40px 35px)" }])
    expect(options.duration).toBe(SHRINK_MS)
    expect(options.fill).toBe("forwards")
    expect(has(".ab-oath")).toBe(true)
    act(() => animation.onfinish?.())
    expect(phases).toEqual(["closing", "closed"])
    expect(has(".ab-oath")).toBe(false)
  })

  it("cancels an animation that is still running when the panel is taken away", () => {
    const { animation } = stubAnimate()
    stubReducedMotion(false)
    show()
    press(q(".ab-oath-icon"))
    act(() => root?.unmount())
    root = null
    expect(animation.cancel).toHaveBeenCalled()
  })

  it("only fades on lite level 2 (a phone that must stay cool): no circle, 200 ms in and 160 ms out", () => {
    const { animation, animate } = stubAnimate()
    stubReducedMotion(false)
    lite.level = 2
    show()
    press(q(".ab-oath-icon"))
    expect(animate.mock.calls[0][0]).toEqual([{ opacity: 0 }, { opacity: 1 }])
    expect(animate.mock.calls[0][1].duration).toBe(FADE_IN_MS)
    act(() => animation.onfinish?.())
    press(byLabel("Close The Oath"))
    expect(animate.mock.calls[1][0]).toEqual([{ opacity: 1 }, { opacity: 0 }])
    expect(animate.mock.calls[1][1].duration).toBe(FADE_OUT_MS)
    expect(animate.mock.calls[1][1].fill).toBe("forwards")
  })

  it("draws a circle on lite level 1 (a plain dark layer, the clip is cheap)", () => {
    const { animate } = stubAnimate()
    stubReducedMotion(false)
    lite.level = 1
    show()
    press(q(".ab-oath-icon"))
    expect(Object.keys(animate.mock.calls[0][0][0])).toEqual(["clipPath"])
  })

  it("does not animate at all for a person who asked for less motion", () => {
    const { animate } = stubAnimate()
    stubReducedMotion(true)
    show()
    press(q(".ab-oath-icon"))
    expect(animate).not.toHaveBeenCalled()
    expect(phases).toEqual(["opening", "open"])
    press(byLabel("Close The Oath"))
    expect(animate).not.toHaveBeenCalled()
    expect(phases).toEqual(["opening", "open", "closing", "closed"])
  })
})

describe("OathPanel: the keyboard and the focus", () => {
  const escape = () => act(() => void document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })))

  it("puts the focus on the close button when the panel opens (it sits where the icon was)", () => {
    show()
    press(q(".ab-oath-icon"))
    expect(document.activeElement).toBe(byLabel("Close The Oath"))
  })

  it("gives the focus back to the icon when the panel has closed", () => {
    show({}, "open")
    press(byLabel("Close The Oath"))
    expect(phases).toEqual(["closing", "closed"])
    expect(document.activeElement).toBe(q(".ab-oath-icon"))
  })

  it("closes on Escape while the panel is open, and ignores Escape while it is closed", () => {
    show()
    escape()
    expect(phases).toEqual([])
    press(q(".ab-oath-icon"))
    phases = []
    escape()
    expect(phases).toEqual(["closing", "closed"])
    phases = []
    escape()
    expect(phases).toEqual([])
  })

  it("does not listen for keys any more once the panel is closing", () => {
    ;(HTMLElement.prototype as unknown as { animate: unknown }).animate = vi.fn(() => ({ onfinish: null, cancel: vi.fn() }))
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
    show({}, "open")
    escape()
    expect(phases).toEqual(["closing"])
    escape()
    expect(phases).toEqual(["closing"])
  })
})

describe("the css of the Oath", () => {
  const css = withoutComments(block(oathCss, "OATH.PANEL"))

  it("is one tagged part with no blur anywhere (a blur over the moving background made the phone laggy)", () => {
    expect(css).not.toMatch(/backdrop-filter|-webkit-backdrop-filter|blur\(/)
  })

  it("makes the panel the same kind of layer as the stop alert: absolute, the whole screen, the same z-index, above the dial and the buttons", () => {
    expect(decl(oathCss, ".ab-oath", "position")).toBe("absolute")
    expect(decl(oathCss, ".ab-oath", "inset")).toBe("0")
    expect(decl(oathCss, ".ab-oath", "z-index")).toBe("2")
    expect(decl(oathCss, ".ab-oath", "z-index")).toBe(decl(timerCss, ".ab-alert", "z-index"))
    expect(decl(timerCss, ".ab-timer-dial", "z-index")).toBe("1")
    expect(decl(oathCss, ".ab-oath-icon", "z-index")).toBe("1")
  })

  it("puts the icon at the top left, clear of the menu button on the right", () => {
    expect(decl(oathCss, ".ab-oath-icon", "position")).toBe("absolute")
    expect(decl(oathCss, ".ab-oath-icon", "top")).toBe("13px")
    expect(decl(oathCss, ".ab-oath-icon", "left")).toBe("18px")
    expect(decl(oathCss, ".ab-oath-icon", "right")).toBeNull()
  })

  it("puts the close button exactly where the icon was, with the same size", () => {
    for (const property of ["top", "left", "width", "height"]) {
      expect(decl(oathCss, ".ab-oath-x", property)).toBe(decl(oathCss, ".ab-oath-icon", property))
    }
  })

  it("hides the timer behind the panel only while it is fully open, so the digits do not shine through, and shows it again while it shrinks", () => {
    expect(css).toContain('.ab-timer[data-oath="open"] > .ab-timer-dial')
    expect(css).toContain('.ab-timer[data-oath="open"] > .ab-timer-side')
    expect(css).toContain('.ab-timer[data-oath="open"] > .ab-oath-icon')
    expect(css).not.toContain('data-oath="closing"')
    expect(css).not.toContain('data-oath="opening"')
    expect(decl(oathCss, '.ab-timer[data-oath="open"] > .ab-timer-dial', "visibility")).toBe("hidden")
  })

  it("scrolls the content by itself when the window is low, and keeps the stopwatch digits at a fixed width", () => {
    expect(decl(oathCss, ".ab-oath-in", "overflow-y")).toBe("auto")
    expect(decl(oathCss, ".ab-oath-dg", "width")).toBe("0.6em")
    expect(decl(oathCss, '.ab-oath-dg[data-colon="true"]', "width")).toBe("0.3em")
    expect(decl(oathCss, ".ab-oath-sw", "font-variant-numeric")).toBe("tabular-nums")
  })

  it("moves nothing by itself except the lit flame and its halo, and only by transform and opacity", () => {
    const keyframes = oathCss.match(/@keyframes[\s\S]*?\n}\n/g) ?? []
    expect(keyframes.length).toBeGreaterThanOrEqual(5)
    for (const frames of keyframes) expect(frames).not.toMatch(/box-shadow|filter|width|height|top|left|margin|padding/)
    const looping = withoutComments(oathCss).match(/[^{}]*\{[^{}]*infinite[^{}]*\}/g) ?? []
    expect(looping.length).toBe(2)
    for (const rule of looping) expect(rule).toMatch(/data-on="true"/)
  })

  it("turns every animation and transition off for a person who asked for less motion", () => {
    const at = oathCss.indexOf("@media (prefers-reduced-motion: reduce)")
    expect(at).toBeGreaterThan(0)
    const media = oathCss.slice(at)
    for (const selector of [".ab-oath-icon", ".ab-oath-icon::before", ".ab-oath-in > *", ".ab-oath-dg", ".ab-oath-v", ".ab-oath-wf", ".ab-oath-bn", ".ab-oath-x"]) {
      expect(media).toContain(selector)
    }
    expect(media).toContain("animation: none !important")
    expect(media).toContain("transition-duration: 0.01ms !important")
  })

  it("lets the content come in three blocks one after the other, and the panel has exactly three blocks", () => {
    expect(decl(oathCss, ".ab-oath-in > :nth-child(1)", "animation-delay")).toBe("300ms")
    expect(decl(oathCss, ".ab-oath-in > :nth-child(2)", "animation-delay")).toBe("360ms")
    expect(decl(oathCss, ".ab-oath-in > :nth-child(3)", "animation-delay")).toBe("420ms")
    show({}, "open")
    expect(q(".ab-oath-in").children.length).toBe(3)
  })

  it("keeps the colours of the approved reference page", () => {
    const vars = decl(oathCss, ".ab-oath", "--ab-oath-em")
    expect(vars).toBe("#ff9444")
    expect(decl(oathCss, ".ab-oath", "--ab-oath-cold")).toBe("#409be9")
    expect(decl(oathCss, ".ab-oath", "--ab-oath-red")).toBe("#ff7a6a")
  })
})

describe("OathPanel: the sheet Habit levels", () => {
  function sheetButton(text: string): HTMLButtonElement {
    const found = [...(container?.querySelectorAll<HTMLButtonElement>(".ab-oath-lv button") ?? [])].find((one) => one.textContent === text)
    if (found === undefined) throw new Error("no button with the words: " + text)
    return found
  }

  it("has a small button above the rows, and no sheet until it is pressed", () => {
    show({}, "open")
    expect(q(".ab-oath-lvbtn").textContent).toBe("Habit levels")
    const text = q(".ab-oath-text")
    const bar = q(".ab-oath-lvbar")
    const firstRow = q(".ab-oath-row")
    expect(bar.contains(q(".ab-oath-lvbtn"))).toBe(true)
    expect(Boolean(text.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
    expect(Boolean(bar.compareDocumentPosition(firstRow) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
    expect(has(".ab-oath-lv")).toBe(false)
  })

  it("shows the sheet in place of the home view: the stopwatch stays, the rows and the two big buttons go, the panel still has three blocks", () => {
    show({}, "open")
    press(q(".ab-oath-lvbtn"))
    expect(has(".ab-oath-lv")).toBe(true)
    expect(has(".ab-oath-home")).toBe(false)
    expect(has(".ab-oath-row")).toBe(false)
    expect(has(".ab-oath-cta")).toBe(false)
    expect(has(".ab-oath-sw")).toBe(true)
    expect(q(".ab-oath-in").children.length).toBe(3)
  })

  it("goes back to the counters with Back, and the focus goes back to the button that opened it", () => {
    show({}, "open")
    press(q(".ab-oath-lvbtn"))
    expect(document.activeElement).toBe(sheetButton("Back"))
    press(sheetButton("Back"))
    expect(has(".ab-oath-lv")).toBe(false)
    expect(has(".ab-oath-home")).toBe(true)
    expect(document.activeElement).toBe(q(".ab-oath-lvbtn"))
  })

  it("reads the numbers and whether they were saved from the hook", () => {
    show({ settings: { levels: { ...OATH_SETTINGS_DEFAULTS.levels, sleep: { mediocreFrom: 10, goodFrom: 16 } }, bathHoldSeconds: 4 }, settingsSaved: true }, "open")
    press(q(".ab-oath-lvbtn"))
    expect([...document.querySelectorAll(".ab-oath-lv .ab-oath-v")].map((one) => one.textContent)).toEqual(["5 h", "8 h", "1200 ml", "2000 ml", "2 times", "3 times", "4 s"])
    expect(sheetButton("Back to the starting numbers").disabled).toBe(false)
  })

  it("offers no way back to the starting numbers while nothing was saved", () => {
    show({ settingsSaved: false }, "open")
    press(q(".ab-oath-lvbtn"))
    expect(() => sheetButton("Back to the starting numbers")).toThrow()
  })

  it("hands Save to the hook with all seven numbers, and Back to the starting numbers to the hook too", async () => {
    const view = show({ saveSettings: vi.fn(async () => ({ ok: true })), resetSettings: vi.fn(async () => ({ ok: true })), settingsSaved: true }, "open")
    press(q(".ab-oath-lvbtn"))
    press(document.querySelector<HTMLElement>('[aria-label="Raise bath, hold time"]') as HTMLElement)
    await act(async () => {
      sheetButton("Save").click()
    })
    expect(view.saveSettings).toHaveBeenCalledTimes(1)
    expect(view.saveSettings.mock.calls[0][0]).toEqual({ ...OATH_SETTINGS_DEFAULTS, bathHoldSeconds: 4 })
    await act(async () => {
      sheetButton("Back to the starting numbers").click()
    })
    expect(view.resetSettings).toHaveBeenCalledTimes(1)
  })

  it("opens without a connection and says that Save needs one", () => {
    show({ link: "offline", canEdit: false, loaded: true }, "open")
    press(q(".ab-oath-lvbtn"))
    expect(has(".ab-oath-lv")).toBe(true)
    expect(sheetButton("Save").disabled).toBe(true)
    expect(q(".ab-oath-lvstatus").textContent).toBe("Saving needs a connection.")
  })

  it("is shut again when the panel closes: the next time the panel opens it starts at the counters", () => {
    show({}, "open")
    press(q(".ab-oath-lvbtn"))
    press(byLabel("Close The Oath"))
    expect(has(".ab-oath")).toBe(false)
    press(q(".ab-oath-icon"))
    expect(has(".ab-oath-home")).toBe(true)
    expect(has(".ab-oath-lv")).toBe(false)
  })
})
// AB:OATH.TESTS:END
