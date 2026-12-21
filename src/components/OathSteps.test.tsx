// @vitest-environment jsdom
/// <reference types="node" />
import { readFileSync } from "node:fs"
import { act, createElement, useEffect, useState } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The whole pledge and break path, through the real panel and the real flow hook. Only the database calls are fakes, and the live state of the panel (useOath, tested in useOath.test.tsx) is a small stand-in that keeps the run it is handed.
type Fake = ReturnType<typeof vi.fn<(...args: unknown[]) => Promise<unknown>>>
const api = vi.hoisted(() => ({ calls: {} as Record<string, unknown> }))
vi.mock("@/lib/oathApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/oathApi")>("@/lib/oathApi")
  const call = (name: string) => (...args: unknown[]) => (api.calls[name] as Fake)(...args)
  return {
    ...actual,
    oathTake: call("take"),
    oathBreak: call("break"),
    oathOutside: call("outside"),
    oathSetTrigger: call("trigger"),
    oathPickMessage: call("pick"),
  }
})
vi.mock("@/lib/timerApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/timerApi")>("@/lib/timerApi")
  return { ...actual, deviceTimeZone: () => "UTC" }
})

const NOW = Date.parse("2026-12-14T10:00:00Z")
const RUN_ID = "11111111-2222-3333-4444-555555555555"

const facts = vi.hoisted(() => ({
  start: { running: false, outsideUntilMs: null as number | null, link: "online" },
  spies: {} as Record<string, ReturnType<typeof vi.fn<(...args: unknown[]) => void>>>,
  change: null as unknown as (next: object) => void,
}))
vi.mock("@/lib/useOath", async () => {
  const react = await vi.importActual<typeof import("react")>("react")
  const maths = await vi.importActual<typeof import("@/lib/oathMaths")>("@/lib/oathMaths")
  return {
    useOath: () => {
      const [view, setView] = react.useState(facts.start)
      facts.change = (next) => setView((old) => ({ ...old, ...next }))
      return {
        link: view.link,
        problem: view.link === "online" ? "" : "No connection. Waiting to reconnect.",
        loaded: true,
        running: view.running,
        seconds: view.running ? 7200 : 0,
        bestSeconds: 86400,
        outsideUntilMs: view.outsideUntilMs,
        serverNowMs: Date.parse("2026-12-14T10:00:00Z"),
        counters: { water: 0, sleepHalfHours: null, face: 0, bathed: false },
        sleepDay: "2026-12-13",
        canEdit: view.link === "online",
        settings: maths.OATH_SETTINGS_DEFAULTS,
        settingsSaved: false,
        tapWater: facts.spies.tapWater,
        moveSleep: facts.spies.moveSleep,
        moveFace: facts.spies.moveFace,
        setBathed: facts.spies.setBathed,
        saveSettings: facts.spies.saveSettings,
        resetSettings: facts.spies.resetSettings,
        drinkWater: facts.spies.drinkWater,
        adoptRun: (run: { outsideUntilMs: number | null } | null, ...rest: unknown[]) => {
          facts.spies.adoptRun(run, ...rest)
          setView((old) => ({ ...old, running: run !== null, outsideUntilMs: run === null ? null : run.outsideUntilMs }))
        },
        reload: facts.spies.reload,
      }
    },
  }
})

import OathPanel, { type OathPhase } from "./OathPanel"
import { OATH_ARM_MS } from "./OathSteps"
import { OathError, type OathMessage, type OathStep } from "@/lib/oathApi"
import { OATH_PLEDGE_DAYS } from "@/lib/oathWords"
import { OATH_LINE_MS } from "@/lib/useOathFlow"

// AB:OATH.TESTS:START
const css = readFileSync("src/oathSteps.css", "utf8").replace(/\r\n/g, "\n")

function message(step: OathStep, over: Partial<OathMessage> = {}): OathMessage {
  return {
    serverNowMs: NOW,
    step,
    id: 1,
    bank: "x",
    num: 1,
    title: "Title of " + step,
    body: "The " + step + " message after {time}.",
    needsTime: true,
    needsBest: false,
    runSeconds: 7200,
    bestSeconds: 86400,
    ...over,
  }
}

let calls: Record<"take" | "break" | "outside" | "trigger" | "pick", Fake>
let root: Root | null = null
let container: HTMLElement | null = null
let setPhase: (phase: OathPhase) => void

function Harness() {
  const [phase, set] = useState<OathPhase>("open")
  useEffect(() => {
    setPhase = set
  }, [set])
  return createElement(OathPanel, { phase, onPhase: set })
}

function show(start: Partial<typeof facts.start> = {}) {
  Object.assign(facts.start, { running: false, outsideUntilMs: null, link: "online" }, start)
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(createElement(Harness)))
}

async function pass(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

const has = (selector: string) => (container?.querySelector(selector) ?? null) !== null
const text = (selector: string) => container?.querySelector(selector)?.textContent ?? null

function button(name: string): HTMLButtonElement {
  const found = [...(container?.querySelectorAll("button") ?? [])].find((one) => one.textContent === name)
  if (found === undefined) throw new Error("no button: " + name)
  return found
}

async function press(name: string) {
  await act(async () => button(name).click())
}

// A step of the path: tap, then wait until the buttons that go forward are open.
async function forward(name: string) {
  await press(name)
  await pass(OATH_ARM_MS)
}

const step = () => container?.querySelector(".ab-oath-flow")?.getAttribute("data-step") ?? "home"

async function toAggressive() {
  show({ running: true })
  await pass(OATH_ARM_MS)
  await forward("Break my oath")
  await forward("Betray yourself")
  await forward("Break it anyway")
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  calls = {
    take: vi.fn(async () => ({ serverNowMs: NOW, run: { id: RUN_ID, startedAtMs: NOW, tz: "UTC", outsideUntilMs: null }, bestSeconds: 86400 })),
    break: vi.fn(async () => ({ serverNowMs: NOW, saved: true, runId: RUN_ID, seconds: 7200, bestSeconds: 86400, isNewBest: false })),
    outside: vi.fn(async () => ({ serverNowMs: NOW, run: { id: RUN_ID, startedAtMs: NOW - 7200000, tz: "UTC", outsideUntilMs: NOW + 3600000 } })),
    trigger: vi.fn(async (_id: unknown, key: unknown) => ({ runId: RUN_ID, trigger: key })),
    pick: vi.fn(async (kind: unknown) => message(kind as OathStep)),
  }
  api.calls = calls
  for (const name of ["tapWater", "moveSleep", "moveFace", "setBathed", "saveSettings", "resetSettings", "drinkWater", "adoptRun", "reload"]) facts.spies[name] = vi.fn<(...args: unknown[]) => void>()
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.useRealTimers()
})

describe("the pledge", () => {
  it("takes the oath only at yes, then stands on the home view again with the oath running", async () => {
    show()
    await press("Start the oath")
    expect(step()).toBe("pledge")
    expect(text(".ab-oath-msg")).toContain("Are you prepared for the strain of the next " + OATH_PLEDGE_DAYS + "?")
    expect(calls.take).not.toHaveBeenCalled()
    await pass(OATH_ARM_MS)
    await press("I am prepared to suffer for my wellbeing.")
    expect(calls.take).toHaveBeenCalledWith("UTC")
    expect(step()).toBe("home")
    expect(text(".ab-oath-note")).toBe("The oath has begun.")
    expect(button("Oath running").disabled).toBe(true)
    await pass(OATH_LINE_MS)
    expect(text(".ab-oath-note")).toBe("")
  })

  it("does nothing at no", async () => {
    show()
    await press("Start the oath")
    await press("I still wanna be miserable.")
    expect(step()).toBe("home")
    expect(calls.take).not.toHaveBeenCalled()
    expect(button("Start the oath").disabled).toBe(false)
  })

  it("keeps yes shut for a short moment, so a double tap does not take the oath", async () => {
    show()
    await press("Start the oath")
    expect(button("I am prepared to suffer for my wellbeing.").disabled).toBe(true)
    await pass(OATH_ARM_MS)
    expect(button("I am prepared to suffer for my wellbeing.").disabled).toBe(false)
  })

  it("stays on the pledge and says why when the call fails, and leaves it when an oath runs already", async () => {
    show()
    await press("Start the oath")
    await pass(OATH_ARM_MS)
    calls.take.mockRejectedValueOnce(new OathError("NO_CONNECTION"))
    await press("I am prepared to suffer for my wellbeing.")
    expect(step()).toBe("pledge")
    expect(text(".ab-oath-note")).toBe("No connection. Waiting to reconnect.")
    calls.take.mockRejectedValueOnce(new OathError("ALREADY_TAKEN"))
    await press("I am prepared to suffer for my wellbeing.")
    expect(step()).toBe("home")
    expect(text(".ab-oath-note")).toBe("An oath is already running.")
    expect(facts.spies.reload).toHaveBeenCalledTimes(1)
  })

  it("sends one call for two taps", async () => {
    let answer: (value: unknown) => void = () => {}
    calls.take.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    show()
    await press("Start the oath")
    await pass(OATH_ARM_MS)
    await press("I am prepared to suffer for my wellbeing.")
    await press("I am prepared to suffer for my wellbeing.")
    expect(calls.take).toHaveBeenCalledTimes(1)
    await act(async () => answer({ serverNowMs: NOW, run: { id: RUN_ID, startedAtMs: NOW, tz: "UTC", outsideUntilMs: null }, bestSeconds: null }))
    expect(step()).toBe("home")
  })
})

describe("the break path", () => {
  it("shows the first message with its title and the time filled in, and goes back without breaking", async () => {
    show({ running: true })
    await press("Break my oath")
    expect(step()).toBe("first")
    expect(calls.pick).toHaveBeenCalledWith("first")
    expect(text(".ab-oath-mt")).toBe("Title of first")
    expect(text(".ab-oath-msg")).toBe("The first message after 2 hours.")
    await press("Don’t break the oath")
    expect(step()).toBe("home")
    expect(text(".ab-oath-note")).toBe("Good. 2 hours and counting.")
    expect(calls.break).not.toHaveBeenCalled()
  })

  it("says it is reading while the message is on its way, and keeps the way forward shut until it is there", async () => {
    let answer: (value: unknown) => void = () => {}
    calls.pick.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    show({ running: true })
    await press("Break my oath")
    await pass(OATH_ARM_MS)
    expect(text(".ab-oath-msg")).toBe("Reading the message…")
    expect(button("Betray yourself").disabled).toBe(true)
    expect(button("Don’t break the oath").disabled).toBe(false)
    await act(async () => answer(message("first")))
    expect(button("Betray yourself").disabled).toBe(false)
  })

  it("throws away a message that comes back after its step was left", async () => {
    let answer: (value: unknown) => void = () => {}
    calls.pick.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    show({ running: true })
    await press("Break my oath")
    await press("Don’t break the oath")
    await act(async () => answer(message("first")))
    expect(step()).toBe("home")
    expect(has(".ab-oath-msg")).toBe(false)
  })

  it("goes first, second, aggressive, each with its own message, and breaks nothing on the way", async () => {
    await toAggressive()
    expect(step()).toBe("aggressive")
    expect(calls.pick.mock.calls.map((one) => one[0])).toEqual(["first", "second", "aggressive"])
    expect(text(".ab-oath-msg")).toBe("The aggressive message after 2 hours.")
    expect(calls.break).not.toHaveBeenCalled()
    expect(has(".ab-oath-sw")).toBe(true)
  })

  it("adds to F and W once each when the two orders are ticked", async () => {
    await toAggressive()
    const orders = [...(container?.querySelectorAll<HTMLButtonElement>(".ab-oath-ck") ?? [])]
    expect(orders.map((one) => one.querySelector("span")?.textContent)).toEqual(["Put the phone down", "Leave the room", "Wash your face", "Drink water"])
    for (const order of [...orders, ...orders]) await act(async () => order.click())
    expect(facts.spies.moveFace).toHaveBeenCalledTimes(1)
    expect(facts.spies.moveFace).toHaveBeenCalledWith(1)
    expect(facts.spies.drinkWater).toHaveBeenCalledTimes(1)
    expect(orders.every((one) => one.getAttribute("aria-pressed") === "true")).toBe(true)
  })

  it("starts one hour outside from the second message and shows the countdown, without breaking", async () => {
    show({ running: true })
    await press("Break my oath")
    await pass(OATH_ARM_MS)
    await press("Betray yourself")
    await press("I’ll go outside for 1 hour")
    expect(calls.outside).toHaveBeenCalledTimes(1)
    expect(step()).toBe("home")
    expect(text(".ab-oath-out")).toBe("Outside hour: 60:00 left")
    expect(text(".ab-oath-note")).toBe("The clock keeps running. See you in an hour.")
    expect(calls.break).not.toHaveBeenCalled()
  })

  it("does not start a second hour while one is counting", async () => {
    show({ running: true, outsideUntilMs: NOW + 1000000 })
    await press("Break my oath")
    await pass(OATH_ARM_MS)
    await press("Betray yourself")
    await press("I’ll go outside for 1 hour")
    expect(calls.outside).not.toHaveBeenCalled()
    expect(step()).toBe("home")
  })

  it("breaks the oath only at Reset the count, then shows the restart message and how long it was", async () => {
    await toAggressive()
    await press("Reset the count")
    expect(calls.break).toHaveBeenCalledTimes(1)
    expect(calls.break).toHaveBeenCalledWith()
    expect(step()).toBe("restart")
    expect(calls.pick).toHaveBeenLastCalledWith("restart")
    expect(text(".ab-oath-result")).toBe("You kept it for 2 hours. Best run: 1 day.")
    expect(button("Skip").disabled).toBe(false)
    await press("Skip")
    expect(calls.trigger).not.toHaveBeenCalled()
    expect(step()).toBe("home")
    expect(button("Start the oath").disabled).toBe(false)
  })

  it("saves what set it off, lets it be changed, and Skip turns into Back to the Oath", async () => {
    await toAggressive()
    await press("Reset the count")
    await press("Stressed")
    expect(calls.trigger).toHaveBeenLastCalledWith(RUN_ID, "stressed")
    expect(button("Stressed").getAttribute("aria-pressed")).toBe("true")
    await press("Late night")
    expect(calls.trigger).toHaveBeenLastCalledWith(RUN_ID, "late_night")
    expect(button("Stressed").getAttribute("aria-pressed")).toBe("false")
    await press("Back to the Oath")
    expect(step()).toBe("home")
  })

  it("does not ask what set it off for a run that was too short to be saved", async () => {
    calls.break.mockResolvedValueOnce({ serverNowMs: NOW, saved: false, runId: null, seconds: 20, bestSeconds: null, isNewBest: false })
    await toAggressive()
    await press("Reset the count")
    expect(has(".ab-oath-chips")).toBe(false)
    expect(text(".ab-oath-result")).toBe("Under a minute, so this run was not counted.")
    expect(button("Back to the Oath").disabled).toBe(false)
  })

  it("stays on the last message when the break cannot be sent, and nothing is reset", async () => {
    await toAggressive()
    calls.break.mockRejectedValueOnce(new OathError("NO_CONNECTION"))
    await press("Reset the count")
    expect(step()).toBe("aggressive")
    expect(text(".ab-oath-note")).toBe("No connection. Waiting to reconnect.")
    expect(facts.spies.adoptRun).not.toHaveBeenCalled()
  })

  it("shows a fixed line when a message cannot be read, so no step is empty", async () => {
    calls.pick.mockRejectedValueOnce(new OathError("NO_MESSAGE"))
    show({ running: true })
    await press("Break my oath")
    await pass(OATH_ARM_MS)
    expect(text(".ab-oath-msg")).toBe("You have kept this for 2 hours. Are you sure?")
    expect(button("Betray yourself").disabled).toBe(false)
  })

  it("goes back to the panel when the oath is not running any more (broken on another device)", async () => {
    calls.pick.mockRejectedValueOnce(new OathError("NOT_TAKEN"))
    show({ running: true })
    await press("Break my oath")
    expect(step()).toBe("home")
    expect(text(".ab-oath-note")).toBe("The oath is not running any more.")
    expect(facts.spies.reload).toHaveBeenCalled()
  })

  it("goes back to the panel when a reading says that the oath stopped", async () => {
    show({ running: true })
    await press("Break my oath")
    await act(async () => facts.change({ running: false }))
    expect(step()).toBe("home")
    expect(text(".ab-oath-note")).toBe("The oath is not running any more.")
  })

  it("forgets the step when the panel is closed", async () => {
    show({ running: true })
    await press("Break my oath")
    await act(async () => setPhase("closed"))
    await act(async () => setPhase("open"))
    expect(step()).toBe("home")
    expect(container?.querySelector(".ab-oath-home")?.getAttribute("data-back")).toBeNull()
  })

  it("gives the focus to the step, and to the close button on the way back", async () => {
    show({ running: true })
    await press("Break my oath")
    expect(document.activeElement?.className).toBe("ab-oath-flow")
    await press("Don’t break the oath")
    expect(document.activeElement?.className).toBe("ab-oath-x")
  })
})

describe("the css of the steps", () => {
  it("has no blur, moves only by transform and opacity, and stands still for a person who asked for less motion", () => {
    expect(css).not.toMatch(/backdrop-filter|filter:\s*blur/)
    for (const frames of css.matchAll(/@keyframes [a-z-]+ \{([\s\S]*?)\n\}/g)) {
      for (const property of frames[1].matchAll(/^\s+([a-z-]+):/gm)) expect(["opacity", "transform"]).toContain(property[1])
    }
    expect(css).not.toContain("infinite")
    expect(css).toContain("@media (prefers-reduced-motion: reduce)")
  })

  it("slides a step in at once: its rule is stronger than the waiting rise of the panel blocks", () => {
    expect(css).toContain(".ab-oath .ab-oath-in > .ab-oath-flow {")
    expect(css).toContain('.ab-oath .ab-oath-in > .ab-oath-home[data-back="true"] {')
  })
})
// AB:OATH.TESTS:END
