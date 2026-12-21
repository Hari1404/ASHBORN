// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The menu, the Pro Timer screen, the Guide screen, the Floors screen, the Calendar screen, the two backgrounds and the database client are replaced by small stand-ins: this file only tests which screen the stub chooses, which background it has and where the menu sits. The Guide screen has its own tests (GuideScreen.test.tsx), the Calendar screen too (CalendarScreen.test.tsx).
// Every screen of the list now has a screen of its own, so the placeholder with Dark Veil (the fallback) is reached only by a screen id that has none yet. A test makes such an id with the stand-in of @/lib/screens below (force.id), because no real id is left to open it with.
const db = vi.hoisted(() => ({ signOuts: 0 }))
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      signOut: () => {
        db.signOuts += 1
        return Promise.resolve({ error: null })
      },
    },
  },
}))
vi.mock("@/lib/lite", () => ({ LITE_LEVEL: 1 }))
// The page address is still read by the real useScreen; only while force.id is set is its answer replaced by that id, and the list of screens has a name for it.
// (the name is kept in a constant: a line that sets an id to a text is read by the checker as the id of an element, and a repeated one as a fault)
const LATER = "later"
const force = vi.hoisted(() => ({ id: null as string | null }))
vi.mock("@/lib/screens", async () => {
  const actual = await vi.importActual<typeof import("@/lib/screens")>("@/lib/screens")
  return {
    ...actual,
    SCREENS: [...actual.SCREENS, { id: "later", label: "Later" }],
    useScreen: () => {
      const real = actual.useScreen()
      return force.id ?? real
    },
  }
})
vi.mock("@/components/DarkVeil", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("canvas", { id: "veil-stub" }) }
})
vi.mock("@/components/OverviewBackground", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("canvas", { id: "ascii-stub" }) }
})
vi.mock("@/components/OverviewHud", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "hud-stub" }) }
})
vi.mock("@/components/OverviewHome", async () => {
  const { createElement: h } = await import("react")
  return {
    default: (props: { title: string; email: string; onSignOut: () => void }) =>
      h("section", { id: "home-stub", "data-title": props.title, "data-email": props.email }, h("button", { id: "home-out", type: "button", onClick: props.onSignOut })),
  }
})
vi.mock("@/components/AppMenu", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("nav", { id: "menu-stub" }) }
})
// The warm-up of the Pro Timer is replaced by a recorder: its own tests are in src/lib/timerWarmup.test.ts.
const warm = vi.hoisted(() => ({ calls: [] as boolean[] }))
vi.mock("@/lib/timerWarmup", () => ({
  warmTimerScreen: (withDatabase: boolean) => {
    warm.calls.push(withDatabase)
  },
}))
vi.mock("@/components/TimerScreen", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("main", { id: "timer-stub" }) }
})
vi.mock("@/components/GuideScreen", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("main", { id: "guide-stub" }) }
})
vi.mock("@/components/FloorsScreen", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("main", { id: "floors-stub" }) }
})
vi.mock("@/components/CalendarScreen", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("main", { id: "calendar-stub" }) }
})

import SignedInStub from "./SignedInStub"

// AB:TIMER.TESTS:START
let root: Root | null = null
let container: HTMLElement | null = null

function open(hash: string): void {
  window.location.hash = hash
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(createElement(SignedInStub, { email: "owner@example.com" })))
}

function has(selector: string): boolean {
  return (container?.querySelector(selector) ?? null) !== null
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  warm.calls = []
  db.signOuts = 0
  force.id = null
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  window.location.hash = ""
})

describe("SignedInStub: which screen is shown", () => {
  it("shows the Pro Timer screen at #timer, and not the placeholder or the background", () => {
    open("#timer")
    expect(has("#timer-stub")).toBe(true)
    expect(has(".ab-stub")).toBe(false)
    expect(has("#veil-stub")).toBe(false)
  })

  it("keeps the menu beside the Pro Timer screen, never inside it", () => {
    open("#timer")
    const menu = container?.querySelector("#menu-stub") ?? null
    expect(menu).not.toBeNull()
    expect(menu?.closest("main")).toBeNull()
    expect(container?.querySelectorAll("main").length).toBe(1)
  })

  it.each(["#overview", "", "#nonsense"])("shows the placeholder with the menu beside it at %j", (hash) => {
    open(hash)
    expect(has(".ab-stub")).toBe(true)
    expect(has("#timer-stub")).toBe(false)
    expect(has("#guide-stub")).toBe(false)
    expect(has("#calendar-stub")).toBe(false)
    expect(container?.querySelector("#menu-stub")?.closest("main")).toBeNull()
  })

  it("shows the Calendar screen at #calendar, and not the placeholder, with the menu beside it and no Dark Veil, title line or Sign out button", () => {
    open("#calendar")
    expect(has("#calendar-stub")).toBe(true)
    expect(has(".ab-stub")).toBe(false)
    expect(has("#timer-stub")).toBe(false)
    expect(has("#guide-stub")).toBe(false)
    expect(has("#floors-stub")).toBe(false)
    expect(has("#veil-stub")).toBe(false)
    expect(has("#ascii-stub")).toBe(false)
    expect(has("#hud-stub")).toBe(false)
    expect(has(".ab-bg")).toBe(false)
    expect(has(".ab-stub-title")).toBe(false)
    expect(has(".ab-stub-button")).toBe(false)
    const menu = container?.querySelector("#menu-stub") ?? null
    expect(menu).not.toBeNull()
    expect(menu?.closest("main")).toBeNull()
    expect(container?.querySelectorAll("main").length).toBe(1)
  })

  it.each(["#overview", "", "#timer", "#guide", "#floors", "#nonsense", "#calendar/1"])("does not draw the Calendar screen at %j", (hash) => {
    open(hash)
    expect(has("#calendar-stub")).toBe(false)
  })

  it.each(["#guide", "#guide/python", "#guide/python/PY-14", "#guide/nonsense"])("shows the Guide screen, and not the placeholder, with the menu beside it at %j", (hash) => {
    open(hash)
    expect(has("#guide-stub")).toBe(true)
    expect(has(".ab-stub")).toBe(false)
    expect(has("#timer-stub")).toBe(false)
    const menu = container?.querySelector("#menu-stub") ?? null
    expect(menu).not.toBeNull()
    expect(menu?.closest("main")).toBeNull()
    expect(container?.querySelectorAll("main").length).toBe(1)
  })

  it.each(["#guide", "#guide/python/PY-14"])("has no Dark Veil, no title line and no Sign out button on the Guide at %j: the Learn screen has its own picture", (hash) => {
    open(hash)
    expect(has("#veil-stub")).toBe(false)
    expect(has("#ascii-stub")).toBe(false)
    expect(has(".ab-bg")).toBe(false)
    expect(has(".ab-stub-title")).toBe(false)
    expect(has(".ab-stub-button")).toBe(false)
  })

  it.each(["#overview", "#calendar", "", "#timer", "#nonsense"])("does not draw the Guide screen at %j", (hash) => {
    open(hash)
    expect(has("#guide-stub")).toBe(false)
  })

  it("shows the Floors screen at #floors, and not the placeholder, with the menu beside it and no Dark Veil, title line or Sign out button", () => {
    open("#floors")
    expect(has("#floors-stub")).toBe(true)
    expect(has(".ab-stub")).toBe(false)
    expect(has("#timer-stub")).toBe(false)
    expect(has("#guide-stub")).toBe(false)
    expect(has("#veil-stub")).toBe(false)
    expect(has("#ascii-stub")).toBe(false)
    expect(has(".ab-stub-title")).toBe(false)
    expect(has(".ab-stub-button")).toBe(false)
    const menu = container?.querySelector("#menu-stub") ?? null
    expect(menu).not.toBeNull()
    expect(menu?.closest("main")).toBeNull()
    expect(container?.querySelectorAll("main").length).toBe(1)
  })

  it.each(["#overview", "#calendar", "", "#timer", "#guide", "#nonsense", "#floors/1"])("does not draw the Floors screen at %j", (hash) => {
    open(hash)
    expect(has("#floors-stub")).toBe(false)
  })

  it.each(["#overview", "", "#nonsense"])("has the Gradient ASCII background of the Overview, and not Dark Veil, at %j", (hash) => {
    open(hash)
    expect(has("#ascii-stub")).toBe(true)
    expect(has("#veil-stub")).toBe(false)
    expect(container?.querySelector("#ascii-stub")?.closest("main.ab-stub")).not.toBeNull()
    expect(has(".ab-bg")).toBe(false)
    expect(container?.querySelector("#home-stub")?.getAttribute("data-title")).toBe("Overview")
  })

  it.each(["#overview", "", "#nonsense"])("shows the countdown and the day of the Pro Timer on the Overview, inside the screen, at %j", (hash) => {
    open(hash)
    expect(container?.querySelector("#hud-stub")?.closest("main.ab-stub")).not.toBeNull()
  })

  it.each(["#calendar", "#guide", "#timer"])("does not show the countdown and the day of the Pro Timer at %j", (hash) => {
    open(hash)
    expect(has("#hud-stub")).toBe(false)
  })

  it("keeps the Dark Veil background in the half-size box ab-bg, and not the Gradient ASCII one, for a screen that has no screen of its own yet", () => {
    force.id = LATER
    open("#overview")
    expect(has("#veil-stub")).toBe(true)
    expect(has("#ascii-stub")).toBe(false)
    expect(container?.querySelector("#veil-stub")?.closest(".ab-bg")).not.toBeNull()
    expect(container?.querySelector(".ab-stub-title")?.textContent).toBe("Later")
    expect(container?.querySelector("#menu-stub")?.closest("main")).toBeNull()
  })

  it.each(["#overview", "", "#nonsense"])("shows the glass panel instead of the placeholder block on the Overview at %j, and its Sign out signs out", (hash) => {
    open(hash)
    const home = container?.querySelector("#home-stub") ?? null
    expect(home?.closest('main.ab-stub[data-screen="overview"]')).not.toBeNull()
    expect(home?.getAttribute("data-email")).toBe("owner@example.com")
    expect(has(".ab-stub-title")).toBe(false)
    expect(has(".ab-stub-note")).toBe(false)
    expect(has(".ab-stub-button")).toBe(false)
    act(() => container?.querySelector<HTMLElement>("#home-out")?.click())
    expect(db.signOuts).toBe(1)
  })

  it("keeps the placeholder and its Sign out for a screen that has no screen of its own yet, with no panel", () => {
    force.id = LATER
    open("#overview")
    expect(has("#home-stub")).toBe(false)
    expect(has("#hud-stub")).toBe(false)
    expect(container?.querySelector("main.ab-stub")?.hasAttribute("data-screen")).toBe(false)
    act(() => container?.querySelector<HTMLElement>(".ab-stub-button")?.click())
    expect(db.signOuts).toBe(1)
  })

  it("follows the page address when the menu changes it", () => {
    open("#overview")
    expect(has("#timer-stub")).toBe(false)
    act(() => {
      window.location.hash = "#timer"
      window.dispatchEvent(new Event("hashchange"))
    })
    expect(has("#timer-stub")).toBe(true)
    act(() => {
      window.location.hash = "#guide"
      window.dispatchEvent(new Event("hashchange"))
    })
    expect(has("#timer-stub")).toBe(false)
    expect(has("#guide-stub")).toBe(true)
    expect(has(".ab-stub")).toBe(false)
    act(() => {
      window.location.hash = "#guide/python"
      window.dispatchEvent(new Event("hashchange"))
    })
    expect(has("#guide-stub")).toBe(true)
  })

  it("changes the screen with the address: Gradient ASCII on the Overview, the Calendar screen with no background of the stub, and back", () => {
    open("#overview")
    expect(has("#ascii-stub")).toBe(true)
    expect(has("#veil-stub")).toBe(false)
    act(() => {
      window.location.hash = "#calendar"
      window.dispatchEvent(new Event("hashchange"))
    })
    expect(has("#ascii-stub")).toBe(false)
    expect(has("#veil-stub")).toBe(false)
    expect(has("#calendar-stub")).toBe(true)
    act(() => {
      window.location.hash = "#overview"
      window.dispatchEvent(new Event("hashchange"))
    })
    expect(has("#ascii-stub")).toBe(true)
    expect(has("#veil-stub")).toBe(false)
    expect(has("#calendar-stub")).toBe(false)
  })
})

describe("SignedInStub: the warm-up of the Pro Timer", () => {
  it.each(["#overview", "#calendar", "#guide", ""])("starts the warm-up once, with the database, when the page is opened at %j", (hash) => {
    open(hash)
    expect(warm.calls).toEqual([true])
  })

  it("starts the warm-up once, without the database, when the page is opened straight on the Pro Timer", () => {
    open("#timer")
    expect(warm.calls).toEqual([false])
  })

  it("does not start it again when the menu changes the screen", () => {
    open("#overview")
    act(() => {
      window.location.hash = "#timer"
      window.dispatchEvent(new Event("hashchange"))
    })
    act(() => {
      window.location.hash = "#guide"
      window.dispatchEvent(new Event("hashchange"))
    })
    expect(warm.calls).toEqual([true])
  })
})
// AB:TIMER.TESTS:END
