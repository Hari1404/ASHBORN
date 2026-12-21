// @vitest-environment jsdom
/// <reference types="node" />
import { readFileSync } from "node:fs"
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import OathLevels from "./OathLevels"
import { OATH_HABITS, OATH_LEVEL_DEFAULTS, OATH_SETTINGS_DEFAULTS, type OathSettings } from "@/lib/oathMaths"
import { levelsLine } from "@/lib/oathView"
import type { SettingsResult } from "@/lib/useOath"

// AB:OATH.TESTS:START
// The sheet Habit levels (OathLevels.tsx). The panel around it is tested in OathPanel.test.tsx, the steppers' rules in oathMaths.test.ts and the words in oathView.test.ts.
const oathCss = readFileSync("src/oath.css", "utf8").replace(/\r\n/g, "\n")

type Props = Parameters<typeof OathLevels>[0]
// What a mock remembers (the test reads the numbers that Save sent).
type Calls = { mock: { calls: unknown[][] } }

let root: Root | null = null
let container: HTMLElement | null = null

function makeProps(over: Partial<Props> = {}): Props {
  return {
    settings: OATH_SETTINGS_DEFAULTS,
    saved: false,
    online: true,
    onSave: vi.fn(async (_settings: OathSettings): Promise<SettingsResult> => ({ ok: true })),
    onReset: vi.fn(async (): Promise<SettingsResult> => ({ ok: true })),
    onBack: vi.fn(),
    ...over,
  }
}

function draw(props: Props) {
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  act(() => root?.render(createElement(OathLevels, props)))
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

function byText(text: string): HTMLButtonElement {
  const found = [...(container?.querySelectorAll<HTMLButtonElement>("button") ?? [])].find((one) => one.textContent === text)
  if (found === undefined) throw new Error("no button with the words: " + text)
  return found
}

function press(element: HTMLElement) {
  act(() => element.click())
}

async function pressAndWait(element: HTMLElement) {
  await act(async () => {
    element.click()
  })
}

function values(): string[] {
  return [...(container?.querySelectorAll(".ab-oath-v") ?? [])].map((one) => one.textContent ?? "")
}

function lines(): string[] {
  return [...(container?.querySelectorAll(".ab-oath-lvline") ?? [])].map((one) => one.textContent ?? "")
}

const STARTING_VALUES = ["5 h", "7 h", "1200 ml", "2000 ml", "2 times", "3 times", "3 s"]

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.restoreAllMocks()
})

describe("OathLevels: what it draws", () => {
  it("has a title, a group for each habit and one for the bath, and seven steppers in the unit of the habit", () => {
    draw(makeProps())
    expect(q(".ab-oath-lvtitle").textContent).toBe("Habit levels")
    expect([...container!.querySelectorAll(".ab-oath-lvname")].map((one) => one.textContent)).toEqual(["Sleep", "Water", "Face washes", "Bath"])
    expect(container!.querySelectorAll(".ab-oath-lvrow").length).toBe(7)
    expect(values()).toEqual(STARTING_VALUES)
  })

  it("says the three ranges of each habit under it, from the numbers shown", () => {
    draw(makeProps())
    expect(lines().slice(0, 3)).toEqual(OATH_HABITS.map((habit) => levelsLine(habit, OATH_LEVEL_DEFAULTS[habit])))
    expect(lines()[0]).toBe("Low under 5 h. Mediocre 5 h to under 7 h. Good 7 h and more.")
  })

  it("shows the saved numbers, not the starting ones, when the database holds others", () => {
    const saved: OathSettings = { levels: { sleep: { mediocreFrom: 11, goodFrom: 16 }, water: { mediocreFrom: 5, goodFrom: 9 }, face: { mediocreFrom: 1, goodFrom: 4 } }, bathHoldSeconds: 4 }
    draw(makeProps({ settings: saved, saved: true }))
    expect(values()).toEqual(["5.5 h", "8 h", "1000 ml", "1800 ml", "1 time", "4 times", "4 s"])
  })

  it("names every stepper and its buttons for a screen reader, and tells the value politely", () => {
    draw(makeProps())
    expect(has('[role="group"][aria-label="Sleep, mediocre from"]')).toBe(true)
    expect(has('[role="group"][aria-label="Bath, hold time"]')).toBe(true)
    expect(byLabel("Lower sleep, mediocre from").textContent).toBe("−")
    expect(byLabel("Raise face washes, good from").textContent).toBe("+")
    expect(q(".ab-oath-v").getAttribute("aria-live")).toBe("polite")
    expect(q(".ab-oath-lvstatus").getAttribute("role")).toBe("status")
  })

  it("puts the focus on its first button when it opens", () => {
    draw(makeProps())
    expect(document.activeElement).toBe(byText("Back"))
  })
})

describe("OathLevels: the steppers", () => {
  it("moves one number by one step and changes its line, and sends nothing", () => {
    const props = makeProps()
    draw(props)
    press(byLabel("Raise sleep, good from"))
    expect(values()[1]).toBe("7.5 h")
    expect(lines()[0]).toBe("Low under 5 h. Mediocre 5 h to under 7.5 h. Good 7.5 h and more.")
    press(byLabel("Lower water, mediocre from"))
    expect(values()[2]).toBe("1000 ml")
    expect(props.onSave).not.toHaveBeenCalled()
    expect(props.onReset).not.toHaveBeenCalled()
  })

  it("stops where the rules stop: mediocre never reaches good", () => {
    draw(makeProps())
    expect(byLabel("Raise face washes, mediocre from").disabled).toBe(true)
    expect(byLabel("Lower face washes, good from").disabled).toBe(true)
    expect(byLabel("Lower face washes, mediocre from").disabled).toBe(false)
    expect(byLabel("Raise face washes, good from").disabled).toBe(false)
    press(byLabel("Raise face washes, good from"))
    expect(byLabel("Raise face washes, mediocre from").disabled).toBe(false)
    expect(byLabel("Lower face washes, good from").disabled).toBe(false)
  })

  it("stops at the limit of the habit: a cut-off never goes below 1 or above the top of its counter", () => {
    draw(makeProps())
    for (let n = 0; n < 40; n++) {
      if (!byLabel("Lower sleep, mediocre from").disabled) press(byLabel("Lower sleep, mediocre from"))
      if (!byLabel("Raise sleep, good from").disabled) press(byLabel("Raise sleep, good from"))
    }
    expect(values()[0]).toBe("0.5 h")
    expect(values()[1]).toBe("14 h")
    expect(byLabel("Lower sleep, mediocre from").disabled).toBe(true)
    expect(byLabel("Raise sleep, good from").disabled).toBe(true)
  })

  it("moves the hold of the bath by one second and stops at 2 and at 4", () => {
    draw(makeProps())
    expect(values()[6]).toBe("3 s")
    press(byLabel("Lower bath, hold time"))
    expect(values()[6]).toBe("2 s")
    expect(byLabel("Lower bath, hold time").disabled).toBe(true)
    press(byLabel("Raise bath, hold time"))
    press(byLabel("Raise bath, hold time"))
    expect(values()[6]).toBe("4 s")
    expect(byLabel("Raise bath, hold time").disabled).toBe(true)
  })
})

describe("OathLevels: Save", () => {
  it("is shut while nothing was changed, opens with a change, and shuts again when the change is undone", () => {
    draw(makeProps())
    expect(byText("Save").disabled).toBe(true)
    press(byLabel("Raise sleep, good from"))
    expect(byText("Save").disabled).toBe(false)
    press(byLabel("Lower sleep, good from"))
    expect(byText("Save").disabled).toBe(true)
  })

  it("sends all seven numbers together, once, and says it was saved", async () => {
    const props = makeProps()
    draw(props)
    press(byLabel("Raise sleep, good from"))
    press(byLabel("Lower water, mediocre from"))
    press(byLabel("Raise bath, hold time"))
    await pressAndWait(byText("Save"))
    expect(props.onSave).toHaveBeenCalledTimes(1)
    const sent = (props.onSave as unknown as Calls).mock.calls[0][0]
    expect(sent).toEqual({ levels: { sleep: { mediocreFrom: 10, goodFrom: 15 }, water: { mediocreFrom: 5, goodFrom: 10 }, face: { mediocreFrom: 2, goodFrom: 3 } }, bathHoldSeconds: 4 })
    expect(q(".ab-oath-lvstatus").textContent).toBe("Saved.")
    expect(q(".ab-oath-lvstatus").getAttribute("data-bad")).toBeNull()
  })

  it("shuts the steppers and both buttons while the save is on its way, and says so", async () => {
    let finish: (result: SettingsResult) => void = () => {}
    const pending = new Promise<SettingsResult>((resolve) => {
      finish = resolve
    })
    const props = makeProps({ onSave: vi.fn((_settings: OathSettings) => pending), saved: true })
    draw(props)
    press(byLabel("Raise sleep, good from"))
    await pressAndWait(byText("Save"))
    expect(byText("Saving…").disabled).toBe(true)
    expect(byLabel("Raise sleep, good from").disabled).toBe(true)
    expect(byLabel("Lower bath, hold time").disabled).toBe(true)
    expect(byText("Back to the starting numbers").disabled).toBe(true)
    await act(async () => finish({ ok: true }))
    expect(byLabel("Lower sleep, good from").disabled).toBe(false)
    expect(q(".ab-oath-lvstatus").textContent).toBe("Saved.")
  })

  it("says why in plain words when it was refused, and keeps what was typed", async () => {
    const props = makeProps({ onSave: vi.fn(async (_settings: OathSettings): Promise<SettingsResult> => ({ ok: false, text: "Those numbers were refused." })) })
    draw(props)
    press(byLabel("Raise sleep, good from"))
    await pressAndWait(byText("Save"))
    expect(q(".ab-oath-lvstatus").textContent).toBe("Those numbers were refused.")
    expect(q(".ab-oath-lvstatus").getAttribute("data-bad")).toBe("true")
    expect(values()[1]).toBe("7.5 h")
    expect(byText("Save").disabled).toBe(false)
  })

  it("clears the last answer as soon as a number moves again", async () => {
    draw(makeProps())
    press(byLabel("Raise sleep, good from"))
    await pressAndWait(byText("Save"))
    expect(q(".ab-oath-lvstatus").textContent).toBe("Saved.")
    press(byLabel("Raise sleep, good from"))
    expect(q(".ab-oath-lvstatus").textContent).toBe("")
  })

  it("does not call anything when there is no connection: the steppers work, Save and the starting numbers wait, and the sheet says why", () => {
    const props = makeProps({ online: false, saved: true })
    draw(props)
    expect(q(".ab-oath-lvstatus").textContent).toBe("Saving needs a connection.")
    press(byLabel("Raise sleep, good from"))
    expect(values()[1]).toBe("7.5 h")
    expect(byText("Save").disabled).toBe(true)
    expect(byText("Back to the starting numbers").disabled).toBe(true)
    press(byText("Save"))
    press(byText("Back to the starting numbers"))
    expect(props.onSave).not.toHaveBeenCalled()
    expect(props.onReset).not.toHaveBeenCalled()
  })
})

describe("OathLevels: back to the starting numbers", () => {
  it("is not there while nothing was saved, and is there once something was", () => {
    draw(makeProps({ saved: false }))
    expect(() => byText("Back to the starting numbers")).toThrow()
    draw(makeProps({ saved: true }))
    expect(byText("Back to the starting numbers").disabled).toBe(false)
  })

  it("asks the database to forget the numbers, shows the starting numbers and says so", async () => {
    const saved: OathSettings = { levels: { sleep: { mediocreFrom: 11, goodFrom: 16 }, water: OATH_LEVEL_DEFAULTS.water, face: OATH_LEVEL_DEFAULTS.face }, bathHoldSeconds: 4 }
    const props = makeProps({ settings: saved, saved: true })
    draw(props)
    expect(values()[0]).toBe("5.5 h")
    await pressAndWait(byText("Back to the starting numbers"))
    expect(props.onReset).toHaveBeenCalledTimes(1)
    expect(props.onSave).not.toHaveBeenCalled()
    expect(values()).toEqual(STARTING_VALUES)
    expect(q(".ab-oath-lvstatus").textContent).toBe("Back to the starting numbers.")
  })

  it("keeps what was shown when the database refuses, and says why", async () => {
    const props = makeProps({ saved: true, onReset: vi.fn(async (): Promise<SettingsResult> => ({ ok: false, text: "Something went wrong. Try again." })) })
    draw(props)
    press(byLabel("Raise sleep, good from"))
    await pressAndWait(byText("Back to the starting numbers"))
    expect(values()[1]).toBe("7.5 h")
    expect(q(".ab-oath-lvstatus").textContent).toBe("Something went wrong. Try again.")
    expect(q(".ab-oath-lvstatus").getAttribute("data-bad")).toBe("true")
  })
})

describe("OathLevels: Back and the database", () => {
  it("goes back without saving and drops what was typed", () => {
    const props = makeProps()
    draw(props)
    press(byLabel("Raise sleep, good from"))
    press(byText("Back"))
    expect(props.onBack).toHaveBeenCalledTimes(1)
    expect(props.onSave).not.toHaveBeenCalled()
  })

  it("follows the database while nothing was edited (another device saved, a new reading)", () => {
    draw(makeProps())
    expect(values()[1]).toBe("7 h")
    draw(makeProps({ settings: { levels: { ...OATH_LEVEL_DEFAULTS, sleep: { mediocreFrom: 10, goodFrom: 16 } }, bathHoldSeconds: 3 }, saved: true }))
    expect(values()[1]).toBe("8 h")
    expect(byText("Save").disabled).toBe(true)
  })

  it("never overwrites what was edited, whatever the database says", () => {
    draw(makeProps())
    press(byLabel("Raise water, good from"))
    draw(makeProps({ settings: { levels: { ...OATH_LEVEL_DEFAULTS, sleep: { mediocreFrom: 10, goodFrom: 16 } }, bathHoldSeconds: 3 }, saved: true }))
    expect(values()[3]).toBe("2200 ml")
    expect(values()[1]).toBe("7 h")
    expect(byText("Save").disabled).toBe(false)
  })

  it("does not count a new object with the same numbers as a change", () => {
    draw(makeProps())
    press(byLabel("Raise water, good from"))
    const copy: OathSettings = { levels: { sleep: { ...OATH_LEVEL_DEFAULTS.sleep }, water: { ...OATH_LEVEL_DEFAULTS.water }, face: { ...OATH_LEVEL_DEFAULTS.face } }, bathHoldSeconds: 3 }
    draw(makeProps({ settings: copy }))
    expect(values()[3]).toBe("2200 ml")
    expect(byText("Save").disabled).toBe(false)
  })

  it("shuts Save again once the database holds the numbers that were typed", () => {
    draw(makeProps())
    press(byLabel("Raise sleep, good from"))
    const saved: OathSettings = { levels: { ...OATH_LEVEL_DEFAULTS, sleep: { mediocreFrom: 10, goodFrom: 15 } }, bathHoldSeconds: 3 }
    draw(makeProps({ settings: saved, saved: true }))
    expect(byText("Save").disabled).toBe(true)
    expect(values()[1]).toBe("7.5 h")
  })
})

describe("the css of the sheet", () => {
  it("uses the colours and the steppers of the panel, and has no number of its own for a level", () => {
    expect(oathCss).toContain(".ab-oath-lvsave {\n  background: var(--ab-oath-em);\n  color: var(--ab-oath-emi);")
    expect(oathCss).toContain(".ab-oath-lvstatus[data-bad=\"true\"] {\n  color: var(--ab-oath-red);")
    const source = readFileSync("src/components/OathLevels.tsx", "utf8")
    expect(source).not.toMatch(/mediocreFrom: \d|goodFrom: \d|bathHoldSeconds: \d/)
  })

  it("turns the transitions of its buttons off for a person who asked for less motion", () => {
    const media = oathCss.slice(oathCss.lastIndexOf("@media (prefers-reduced-motion: reduce)"))
    for (const selector of [".ab-oath-lvbtn", ".ab-oath-lvback", ".ab-oath-lvsave", ".ab-oath-lvreset"]) expect(media).toContain(selector)
  })
})
// AB:OATH.TESTS:END
