// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import CalendarBadges from "@/components/CalendarBadges"
import type { CalendarBadge, CalendarIcon } from "@/lib/calendarLayers"

// AB:CALENDAR.TESTS:START
// Tests of the small signs on a day (src/components/CalendarBadges.tsx, DECISIONS_CALENDAR.md sections 4 and 8): one badge for every CalendarBadge, the picture from its icon, the glyph when the icon is not drawn, and the look from data-tone and data-ring.
let root: Root | null = null
let container: HTMLElement | null = null

function show(badges: readonly CalendarBadge[]): HTMLElement {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(createElement(CalendarBadges, { badges })))
  return container
}

function badge(over: Partial<CalendarBadge> = {}): CalendarBadge {
  return { key: "water", icon: "water", glyph: "W", tone: "good", ring: false, text: "water good", ...over }
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})
afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
})

describe("CalendarBadges", () => {
  it("draws nothing at all for a day with no badge", () => {
    const view = show([])
    expect(view.innerHTML).toBe("")
  })

  it("draws one round badge for every badge, in the order given, hidden from a screen reader", () => {
    const view = show([badge({ key: "sleep", icon: "sleep", glyph: "S" }), badge({ key: "water" }), badge({ key: "face", icon: "face", glyph: "F" })])
    expect(view.querySelector(".ab-cal-badges")?.getAttribute("aria-hidden")).toBe("true")
    const found = [...view.querySelectorAll(".ab-cal-bd")]
    expect(found).toHaveLength(3)
    expect(found.map((el) => el.getAttribute("data-kind"))).toEqual(["sleep", "water", "face"])
  })

  it.each(["water", "sleep", "face", "floor", "oath", "skip", "miss"] as CalendarIcon[])("draws a picture for the icon %s", (icon) => {
    const view = show([badge({ key: icon, icon, glyph: "7" })])
    const svg = view.querySelector(".ab-cal-bd svg")
    expect(svg).not.toBeNull()
    expect(svg?.getAttribute("viewBox")).toBe("0 0 24 24")
    expect(svg?.getAttribute("focusable")).toBe("false")
    expect(svg?.children.length).toBeGreaterThan(0)
  })

  it("writes the number of the floor beside the picture of the floor, and no text beside the others", () => {
    const floor = show([badge({ key: "floor", icon: "floor", glyph: "3", tone: "hit" })])
    expect(floor.querySelector(".ab-cal-bd b")?.textContent).toBe("3")
    act(() => root?.unmount())
    container?.remove()
    const water = show([badge({ icon: "water", glyph: "W" })])
    expect(water.querySelector(".ab-cal-bd b")).toBeNull()
    expect(water.querySelector(".ab-cal-bd")?.textContent).toBe("")
  })

  it("draws the glyph as text, with no picture, for a badge that has no icon (a layer added later)", () => {
    const view = show([badge({ key: "books", icon: undefined, glyph: "B", tone: "good" })])
    expect(view.querySelector(".ab-cal-bd svg")).toBeNull()
    expect(view.querySelector(".ab-cal-bd b")?.textContent).toBe("B")
    expect(view.querySelector(".ab-cal-bd")?.getAttribute("data-kind")).toBe("glyph")
  })

  it("draws the glyph for an icon that this file does not know", () => {
    const view = show([badge({ key: "x", icon: "telescope" as unknown as CalendarIcon, glyph: "T" })])
    expect(view.querySelector(".ab-cal-bd svg")).toBeNull()
    expect(view.querySelector(".ab-cal-bd b")?.textContent).toBe("T")
  })

  it("passes the tone to the css, and the ring only when the badge has one", () => {
    const view = show([badge({ key: "a", tone: "low" }), badge({ key: "b", tone: "hit", ring: true })])
    const [first, second] = [...view.querySelectorAll(".ab-cal-bd")]
    expect(first?.getAttribute("data-tone")).toBe("low")
    expect(first?.hasAttribute("data-ring")).toBe(false)
    expect(second?.getAttribute("data-tone")).toBe("hit")
    expect(second?.getAttribute("data-ring")).toBe("on")
  })

  it("does not put the words of the badge on the screen (they are in the label of the tile)", () => {
    const view = show([badge({ text: "water good" })])
    expect(view.textContent).not.toContain("water good")
    expect(view.querySelector("[aria-label]")).toBeNull()
  })
})
// AB:CALENDAR.TESTS:END
