// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import GooeyNav from "./GooeyNav"

// AB:TIMER.TESTS:START
// jsdom has no WebGL 2 and no layout, so these tests check what the switch promises in every mode: real buttons, the words, the pressed word, the call of onChange, the flat mode that never asks for WebGL, and the plain pill when WebGL 2 is missing.
let root: Root | null = null
let container: HTMLElement | null = null
const ITEMS = [{ label: "Tag" }, { label: "Learn" }]

function show(props: Partial<Parameters<typeof GooeyNav>[0]> = {}): void {
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  act(() => root?.render(createElement(GooeyNav, { items: ITEMS, activeIndex: 0, onChange: () => {}, ...props })))
}
function buttons(): HTMLButtonElement[] {
  return Array.from(container?.querySelectorAll<HTMLButtonElement>(".gooey-nav__list:not(.gooey-nav__list--active) button") ?? [])
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})
afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
  vi.restoreAllMocks()
})

describe("GooeyNav", () => {
  it("draws one real button for each word, and marks the active one as pressed", () => {
    show({ activeIndex: 1 })
    expect(buttons().map((b) => b.textContent)).toEqual(["Tag", "Learn"])
    expect(buttons().map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true"])
  })

  it("hides the copy of the words under the pill from screen readers, and the canvas too", () => {
    show()
    expect(container?.querySelector(".gooey-nav__list--active")?.getAttribute("aria-hidden")).toBe("true")
    expect(container?.querySelector("canvas")?.getAttribute("aria-hidden")).toBe("true")
  })

  it("calls onChange with the index of another word, and not for the word that is active already", () => {
    const onChange = vi.fn()
    show({ onChange })
    act(() => buttons()[0]?.click())
    expect(onChange).not.toHaveBeenCalled()
    act(() => buttons()[1]?.click())
    expect(onChange).toHaveBeenCalledWith(1)
  })

  it("is a controlled switch: it follows activeIndex and does not change by itself", () => {
    show({ activeIndex: 0 })
    act(() => buttons()[1]?.click())
    expect(buttons().map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "false"])
    show({ activeIndex: 1 })
    expect(buttons().map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true"])
  })

  it("turns every button off when disabled", () => {
    show({ disabled: true })
    expect(buttons().every((b) => b.disabled)).toBe(true)
  })

  it("gives the nav its name and the flat class in flat mode", () => {
    show({ ariaLabel: "Kind of label", flat: true })
    const nav = container?.querySelector("nav")
    expect(nav?.getAttribute("aria-label")).toBe("Kind of label")
    expect(nav?.classList.contains("gooey-nav--flat")).toBe(true)
  })

  it("flat mode never asks the browser for WebGL 2 and shows the plain pill", () => {
    const get = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null)
    show({ flat: true })
    expect(get).not.toHaveBeenCalled()
    expect(container?.querySelector<HTMLElement>(".gooey-nav__fallback")?.style.display).toBe("block")
    expect(container?.querySelector<HTMLElement>("canvas")?.style.display).toBe("none")
  })

  it("without WebGL 2 the plain pill is shown, and it takes the clip of the active word", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null)
    show()
    expect(container?.querySelector<HTMLElement>(".gooey-nav__fallback")?.style.display).toBe("block")
    expect(container?.querySelector<HTMLElement>(".gooey-nav__list--active")?.style.clipPath).toContain("path(")
  })

  it("takes the colour of the pill from the color prop and picks a readable ink for it", () => {
    show({ color: "#2563eb" })
    expect(container?.querySelector<HTMLElement>("nav")?.style.getPropertyValue("--gn-pill")).toBe("#2563eb")
    expect(container?.querySelector<HTMLElement>("nav")?.style.getPropertyValue("--gn-active-ink")).toBe("#ffffff")
    show({ color: "#f4f4f5" })
    expect(container?.querySelector<HTMLElement>("nav")?.style.getPropertyValue("--gn-active-ink")).toBe("#18161d")
  })
})
// AB:TIMER.TESTS:END
