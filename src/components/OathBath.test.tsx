// @vitest-environment jsdom
/// <reference types="node" />
import { readFileSync } from "node:fs"
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import OathBath, { BATH_VIBRATE_MS } from "./OathBath"
import { BATH_HOLD_DEFAULT_SECONDS, bathHoldMs } from "@/lib/oathMaths"
import { bathHint, bathLine, bathSaid } from "@/lib/oathView"

// AB:OATH.TESTS:START
// The label of the Face washes row, held to mark the day as bathed (OathBath.tsx, DECISIONS_OATH_HABITS.md section 4). The component has no timer for the fill: the tests below look at what it says (data-full, data-holding, the words), at what it sends (onChange) and at the css that moves the fill.
// The css is read as plain text from the project root, where npm test runs.
const oathCss = readFileSync("src/oath.css", "utf8").replace(/\r\n/g, "\n")

const withoutComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, "")

// The value of a property in the last rule whose selector list holds exactly this selector.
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

// The css of the bath without its media block of reduced motion (that block comes later and has the same selectors).
const bathCss = oathCss.slice(oathCss.indexOf("/* ---- The bath:"), oathCss.indexOf("@media (prefers-reduced-motion: reduce) {\n  .ab-oath-bfill"))
const reducedCss = oathCss.slice(oathCss.indexOf("@media (prefers-reduced-motion: reduce) {\n  .ab-oath-bfill"), oathCss.indexOf("/* ---- Start the oath and Break my oath ----"))

type Props = { bathed: boolean; holdMs: number; shut: boolean }

let root: Root | null = null
let container: HTMLElement | null = null
let change = vi.fn<(bathed: boolean) => void>()
let last: Props = { bathed: false, holdMs: 3000, shut: false }

function show(over: Partial<Props> = {}) {
  last = { bathed: false, holdMs: 3000, shut: false, ...over }
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  act(() => root?.render(createElement(OathBath, { ...last, onChange: change })))
}

function q(selector: string): HTMLElement {
  const found = container?.querySelector<HTMLElement>(selector) ?? null
  if (found === null) throw new Error("not found: " + selector)
  return found
}

const button = () => q(".ab-oath-bhold") as HTMLButtonElement
const bath = () => q(".ab-oath-bath")

function down(button_: HTMLElement = button(), buttonNumber = 0) {
  act(() => {
    button_.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: buttonNumber }))
  })
}

// React builds onPointerLeave from pointerout (a pointer that goes out of the label to nothing), so that is the event a finger leaving the label sends here.
function up(type: "pointerup" | "pointerleave" | "pointercancel" = "pointerup", element: HTMLElement = button()) {
  act(() => {
    element.dispatchEvent(new MouseEvent(type === "pointerleave" ? "pointerout" : type, { bubbles: true, relatedTarget: null }))
  })
}

function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

// Returns false when the page code stopped the default action of the key.
function key(type: "keydown" | "keyup", name: string, repeat = false): boolean {
  let allowed = true
  act(() => {
    allowed = button().dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true, repeat }))
  })
  return allowed
}

const holding = () => bath().getAttribute("data-holding")
const full = () => bath().getAttribute("data-full")

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  change = vi.fn<(bathed: boolean) => void>()
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.useRealTimers()
  vi.restoreAllMocks()
  delete (navigator as { vibrate?: unknown }).vibrate
})

describe("OathBath: what it draws", () => {
  it("draws two layers that hold the same words: the plain label and the ember layer over it", () => {
    show()
    const plain = button().querySelector(".ab-oath-btxt")!
    const ember = q(".ab-oath-bfill .ab-oath-btxt")
    expect(plain.textContent).toBe("Face washestimes today")
    expect(ember.textContent).toBe(plain.textContent)
    expect(button().querySelector(".ab-oath-letter")!.textContent).toBe("F")
    expect(q(".ab-oath-iletter").textContent).toBe("F")
    expect(q(".ab-oath-bfill").getAttribute("aria-hidden")).toBe("true")
  })

  it("says times today before the day is marked and bathed today after, in both layers", () => {
    show()
    expect(button().querySelector(".ab-oath-rs")!.textContent).toBe(bathLine(false))
    expect(q(".ab-oath-irs").textContent).toBe("times today")
    show({ bathed: true })
    expect(button().querySelector(".ab-oath-rs")!.textContent).toBe(bathLine(true))
    expect(q(".ab-oath-irs").textContent).toBe("bathed today")
  })

  it("is one button that says whether the day is marked (aria-pressed)", () => {
    show()
    expect(button().tagName).toBe("BUTTON")
    expect(button().getAttribute("type")).toBe("button")
    expect(button().getAttribute("aria-pressed")).toBe("false")
    show({ bathed: true })
    expect(button().getAttribute("aria-pressed")).toBe("true")
  })

  it("tells a screen reader what the hold does, in the words of the setting", () => {
    show()
    const hint = document.getElementById(button().getAttribute("aria-describedby")!)!
    expect(hint.textContent).toBe(bathHint(3000, false))
    expect(hint.textContent).toBe("Press and hold for 3 seconds to mark today as bathed")
    show({ holdMs: 4000, bathed: true })
    expect(document.getElementById(button().getAttribute("aria-describedby")!)!.textContent).toBe("Press and hold for 4 seconds to take the bath mark off today")
  })

  it("hands the hold time of the setting to the css as --ab-oath-hold", () => {
    show()
    expect(bath().style.getPropertyValue("--ab-oath-hold")).toBe("3000ms")
    show({ holdMs: 2000 })
    expect(bath().style.getPropertyValue("--ab-oath-hold")).toBe("2000ms")
    show({ holdMs: 4000 })
    expect(bath().style.getPropertyValue("--ab-oath-hold")).toBe("4000ms")
  })

  it("is empty when not bathed and full when bathed, and says which with data-bathed", () => {
    show()
    expect(full()).toBeNull()
    expect(bath().getAttribute("data-bathed")).toBeNull()
    show({ bathed: true })
    expect(full()).toBe("on")
    expect(bath().getAttribute("data-bathed")).toBe("on")
  })

  it("is shut with the panel: the button is disabled and the label is marked", () => {
    show({ shut: true })
    expect(button().disabled).toBe(true)
    expect(bath().getAttribute("data-shut")).toBe("on")
    show()
    expect(button().disabled).toBe(false)
    expect(bath().getAttribute("data-shut")).toBeNull()
  })

  it("fills while it is held (data-full = bathed XOR held) and drains while a bathed day is held, which is the undo", () => {
    show()
    down()
    expect(holding()).toBe("on")
    expect(full()).toBe("on")
    up()
    expect(holding()).toBeNull()
    expect(full()).toBeNull()
    show({ bathed: true })
    expect(full()).toBe("on")
    down()
    expect(holding()).toBe("on")
    expect(full()).toBeNull()
    up()
    expect(full()).toBe("on")
  })
})

describe("OathBath: the hold with a finger", () => {
  it("sends bathed once, when the whole hold time is over, and not before", () => {
    show()
    down()
    wait(2999)
    expect(change).not.toHaveBeenCalled()
    wait(1)
    expect(change).toHaveBeenCalledTimes(1)
    expect(change).toHaveBeenCalledWith(true)
    wait(10000)
    expect(change).toHaveBeenCalledTimes(1)
    expect(holding()).toBeNull()
  })

  it("does nothing when the hold is let go 1 ms before the end", () => {
    show()
    down()
    wait(2999)
    up()
    wait(10000)
    expect(change).not.toHaveBeenCalled()
    expect(holding()).toBeNull()
  })

  it("does nothing on a tap", () => {
    show()
    down()
    wait(80)
    up()
    wait(10000)
    expect(change).not.toHaveBeenCalled()
  })

  it("ends the hold when the finger leaves the label, when the touch is cancelled and when the focus goes", () => {
    for (const how of ["leave", "cancel", "blur"]) {
      show()
      down()
      wait(1000)
      expect(holding()).toBe("on")
      if (how === "leave") up("pointerleave")
      if (how === "cancel") up("pointercancel")
      if (how === "blur") {
        act(() => button().focus())
        act(() => button().blur())
      }
      expect(holding()).toBeNull()
      wait(10000)
      expect(change).not.toHaveBeenCalled()
    }
  })

  it("starts no hold with another mouse button", () => {
    show()
    down(button(), 2)
    expect(holding()).toBeNull()
    down(button(), 1)
    expect(holding()).toBeNull()
    wait(10000)
    expect(change).not.toHaveBeenCalled()
  })

  it("does not start the time again when the label is pressed a second time during a hold", () => {
    show()
    down()
    wait(2000)
    down()
    wait(1000)
    expect(change).toHaveBeenCalledTimes(1)
    wait(10000)
    expect(change).toHaveBeenCalledTimes(1)
  })

  it("takes the mark off with a second whole hold on a bathed day", () => {
    show({ bathed: true })
    down()
    wait(3000)
    expect(change).toHaveBeenCalledTimes(1)
    expect(change).toHaveBeenCalledWith(false)
  })

  it("holds for as long as the setting says: 2 seconds and 4 seconds", () => {
    show({ holdMs: 2000 })
    down()
    wait(1999)
    expect(change).not.toHaveBeenCalled()
    wait(1)
    expect(change).toHaveBeenCalledWith(true)
    change.mockClear()
    show({ holdMs: 4000 })
    down()
    wait(3999)
    expect(change).not.toHaveBeenCalled()
    wait(1)
    expect(change).toHaveBeenCalledWith(true)
  })

  it("starts from the starting hold time of the settings (a copy of oathMaths, not a number of its own)", () => {
    show({ holdMs: bathHoldMs(BATH_HOLD_DEFAULT_SECONDS) })
    down()
    wait(bathHoldMs(BATH_HOLD_DEFAULT_SECONDS) - 1)
    expect(change).not.toHaveBeenCalled()
    wait(1)
    expect(change).toHaveBeenCalledTimes(1)
  })

  it("vibrates for " + String(BATH_VIBRATE_MS) + " ms when a hold is whole, where the phone can", () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true })
    show()
    down()
    wait(2999)
    expect(vibrate).not.toHaveBeenCalled()
    wait(1)
    expect(vibrate).toHaveBeenCalledTimes(1)
    expect(vibrate).toHaveBeenCalledWith(BATH_VIBRATE_MS)
    expect(BATH_VIBRATE_MS).toBe(40)
  })

  it("does not fail on a phone that cannot vibrate", () => {
    expect((navigator as { vibrate?: unknown }).vibrate).toBeUndefined()
    show()
    down()
    wait(3000)
    expect(change).toHaveBeenCalledWith(true)
  })

  it("sends nothing when the panel shuts in the middle of a hold", () => {
    show()
    down()
    wait(1500)
    show({ shut: true })
    expect(holding()).toBeNull()
    wait(10000)
    expect(change).not.toHaveBeenCalled()
  })

  it("starts no hold while the panel is shut", () => {
    show({ shut: true })
    down()
    expect(holding()).toBeNull()
    wait(10000)
    expect(change).not.toHaveBeenCalled()
  })

  it("sends nothing when the bath changes from elsewhere in the middle of a hold (another device, a reading)", () => {
    show()
    down()
    wait(1500)
    show({ bathed: true })
    expect(holding()).toBeNull()
    wait(10000)
    expect(change).not.toHaveBeenCalled()
  })

  it("sends nothing when the label goes away in the middle of a hold", () => {
    show()
    down()
    wait(1500)
    act(() => root?.unmount())
    root = null
    container?.remove()
    container = null
    wait(10000)
    expect(change).not.toHaveBeenCalled()
  })

  it("blocks the menu of a long press", () => {
    show()
    let allowed = true
    act(() => {
      allowed = button().dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))
    })
    expect(allowed).toBe(false)
  })

  it("says what it did to a screen reader when a hold is whole, both ways", () => {
    show()
    expect(q('[role="status"]').textContent).toBe("")
    down()
    wait(3000)
    expect(q('[role="status"]').textContent).toBe(bathSaid(true))
    show({ bathed: true })
    down()
    wait(3000)
    expect(q('[role="status"]').textContent).toBe("Today is no longer marked as bathed.")
  })

  it("uses the newest onChange for a hold that is on its way", () => {
    show()
    down()
    wait(1000)
    const newer = vi.fn()
    act(() => root?.render(createElement(OathBath, { ...last, onChange: newer })))
    wait(2000)
    expect(change).not.toHaveBeenCalled()
    expect(newer).toHaveBeenCalledWith(true)
  })
})

describe("OathBath: the hold with a key", () => {
  it("holds with Space as a finger does: whole time = one onChange(true)", () => {
    show()
    key("keydown", " ")
    expect(holding()).toBe("on")
    wait(2999)
    expect(change).not.toHaveBeenCalled()
    wait(1)
    expect(change).toHaveBeenCalledTimes(1)
    expect(change).toHaveBeenCalledWith(true)
    key("keyup", " ")
    expect(change).toHaveBeenCalledTimes(1)
  })

  it("holds with Enter as well", () => {
    show({ bathed: true })
    key("keydown", "Enter")
    wait(3000)
    expect(change).toHaveBeenCalledWith(false)
  })

  it("does nothing when the key is let go before the end", () => {
    show()
    key("keydown", " ")
    wait(2999)
    key("keyup", " ")
    expect(holding()).toBeNull()
    wait(10000)
    expect(change).not.toHaveBeenCalled()
  })

  it("ignores the repeats of a key that is kept down (the time is not started again)", () => {
    show()
    key("keydown", " ")
    wait(2000)
    key("keydown", " ", true)
    wait(1000)
    expect(change).toHaveBeenCalledTimes(1)
  })

  it("ignores every other key and leaves it alone", () => {
    show()
    expect(key("keydown", "a")).toBe(true)
    expect(key("keydown", "Tab")).toBe(true)
    expect(key("keydown", "Escape")).toBe(true)
    expect(holding()).toBeNull()
    wait(10000)
    expect(change).not.toHaveBeenCalled()
  })

  it("stops the default action of Space and Enter (no scroll, no click)", () => {
    show()
    expect(key("keydown", " ")).toBe(false)
    expect(key("keyup", " ")).toBe(false)
    expect(key("keydown", "Enter")).toBe(false)
    expect(key("keyup", "Enter")).toBe(false)
  })

  it("lets a finger not end a key hold, and a key not end a finger hold", () => {
    show()
    key("keydown", " ")
    up()
    expect(holding()).toBe("on")
    wait(3000)
    expect(change).toHaveBeenCalledTimes(1)
    change.mockClear()
    show({ bathed: true })
    down()
    key("keyup", " ")
    expect(holding()).toBe("on")
    up()
    expect(holding()).toBeNull()
    wait(10000)
    expect(change).not.toHaveBeenCalled()
  })

  it("starts no key hold while the panel is shut", () => {
    show({ shut: true })
    key("keydown", " ")
    expect(holding()).toBeNull()
    wait(10000)
    expect(change).not.toHaveBeenCalled()
  })
})

describe("OathBath: the press of a screen reader", () => {
  it("counts a click with no pointer and no key as a whole hold, both ways", () => {
    show()
    act(() => button().click())
    expect(change).toHaveBeenCalledTimes(1)
    expect(change).toHaveBeenLastCalledWith(true)
    show({ bathed: true })
    act(() => button().click())
    expect(change).toHaveBeenCalledTimes(2)
    expect(change).toHaveBeenLastCalledWith(false)
    expect(q('[role="status"]').textContent).toBe(bathSaid(false))
  })

  it("does nothing on the click that follows a finger (a click with a detail is not a screen reader's)", () => {
    show()
    act(() => {
      button().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }))
    })
    expect(change).not.toHaveBeenCalled()
  })

  it("does nothing on a click while the panel is shut or while a hold is on its way", () => {
    show({ shut: true })
    act(() => button().click())
    expect(change).not.toHaveBeenCalled()
    show()
    down()
    act(() => button().click())
    expect(change).not.toHaveBeenCalled()
  })
})

describe("OathBath: the css", () => {
  it("starts at the starting hold time of the setting, so the label is right before the component writes its own", () => {
    expect(decl(bathCss, ".ab-oath-bath", "--ab-oath-hold")).toBe(String(bathHoldMs(BATH_HOLD_DEFAULT_SECONDS)) + "ms")
  })

  it("covers the label side of the row only, so the plus and minus of the count stay on the dark", () => {
    expect(decl(bathCss, ".ab-oath-bath", "grid-column")).toBe("1 / 3")
    expect(decl(bathCss, ".ab-oath-bath", "position")).toBe("relative")
  })

  it("puts the dark ink of the ember on the ember fill", () => {
    expect(decl(bathCss, ".ab-oath-bfill", "background")).toBe("var(--ab-oath-em)")
    expect(decl(bathCss, ".ab-oath-bfill", "color")).toBe("var(--ab-oath-emi)")
    expect(decl(bathCss, ".ab-oath-bfill", "pointer-events")).toBe("none")
  })

  it("moves the fill in the hold time, linear, while it is held, and back in 200 ms when let go", () => {
    expect(decl(bathCss, ".ab-oath-bath[data-holding=\"on\"] .ab-oath-bfill", "transition")).toBe("clip-path var(--ab-oath-hold) linear")
    expect(decl(bathCss, ".ab-oath-bfill", "transition")).toBe("clip-path 200ms ease")
    expect(decl(bathCss, ".ab-oath-bfill", "clip-path")).toContain("inset(0 100% 0 0")
    expect(decl(bathCss, ".ab-oath-bath[data-full=\"on\"] .ab-oath-bfill", "clip-path")).toContain("inset(0 0 0 0")
  })

  it("fades the ember layer in over the hold time for a person who asked for less motion", () => {
    expect(reducedCss.startsWith("@media (prefers-reduced-motion: reduce)")).toBe(true)
    // nothing is clipped, empty or full: the layer is there all the time and only its opacity moves
    expect(decl(reducedCss, ".ab-oath-bfill", "clip-path")).toBe("none")
    expect(decl(reducedCss, ".ab-oath-bath[data-full=\"on\"] .ab-oath-bfill", "clip-path")).toBe("none")
    expect(decl(reducedCss, ".ab-oath-bfill", "opacity")).toBe("0")
    expect(decl(reducedCss, ".ab-oath-bath[data-full=\"on\"] .ab-oath-bfill", "opacity")).toBe("1")
    expect(decl(reducedCss, ".ab-oath-bath[data-holding=\"on\"] .ab-oath-bfill", "transition")).toBe("opacity var(--ab-oath-hold) linear")
  })

  it("lets no text be selected and no callout open while the label is held", () => {
    expect(decl(bathCss, ".ab-oath-bhold", "user-select")).toBe("none")
    expect(decl(bathCss, ".ab-oath-bhold", "-webkit-user-select")).toBe("none")
    expect(decl(bathCss, ".ab-oath-bhold", "-webkit-touch-callout")).toBe("none")
  })

  it("keeps the words for a screen reader off the screen (visually hidden, not display none)", () => {
    expect(decl(bathCss, ".ab-oath-sr", "position")).toBe("absolute")
    expect(decl(bathCss, ".ab-oath-sr", "width")).toBe("1px")
    expect(decl(bathCss, ".ab-oath-sr", "display")).toBeNull()
  })

  it("greys the whole label while it is shut", () => {
    expect(decl(bathCss, ".ab-oath-bath[data-shut=\"on\"]", "opacity")).toBe("0.4")
  })
})
// AB:OATH.TESTS:END
