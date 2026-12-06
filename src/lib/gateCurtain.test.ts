// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { CURTAIN, CURTAIN_HELD, curtainWay, gateCurtainSteps, paperColourOf, placeKind, playCurtain, slowOf, type CurtainJob, type CurtainWay } from "./gateCurtain"
import { LEARN_INDEX } from "./learnRules"
import { resolveGuideAddress, type ResolvedGuide } from "./learnView"

// The curtain of Packet F3f. curtainWay, CURTAIN and gateCurtainSteps are pure; playCurtain is run in jsdom with fake timers (no layout and no css here: what it does is read from the attributes it writes and from the calls it makes).
const at = (subject: string | null, item: string | null = null): ResolvedGuide => resolveGuideAddress({ subject, item }, LEARN_INDEX)
const PAPER = new Set(["PYG-1", "PYG-2"])
const isPaper = (tag: string): boolean => PAPER.has(tag)
const HUB = at(null)

describe("placeKind: which places are paper", () => {
  it("is paper for an item that has a document, and dark for the hub, a subject, an item card and a gate with no document", () => {
    expect(placeKind(at("python", "PYG-1"), isPaper)).toBe("paper")
    expect(placeKind(HUB, isPaper)).toBe("dark")
    expect(placeKind(at("python"), isPaper)).toBe("dark")
    expect(placeKind(at("python", "PY-5"), isPaper)).toBe("dark")
    expect(placeKind(at("python", "PYG-3"), isPaper)).toBe("dark") // a gate that has no document yet keeps the dark page
  })
})

describe("curtainWay: which change of place gets the curtain", () => {
  it("opens it when a gate (paper) takes the place of a subject, of an item card or of the hub", () => {
    expect(curtainWay(at("python"), at("python", "PYG-1"), isPaper)).toBe("open") // the tile of the gate
    expect(curtainWay(at("python", "PY-5"), at("python", "PYG-1"), isPaper)).toBe("open") // the arrow of the last card: a step, still the curtain
    expect(curtainWay(HUB, at("python", "PYG-1"), isPaper)).toBe("open") // an address typed in
  })

  it("closes it when a subject, an item card or the hub takes the place of a gate", () => {
    expect(curtainWay(at("python", "PYG-1"), at("python"), isPaper)).toBe("close") // Back, Escape, the browser's Back
    expect(curtainWay(at("python", "PYG-1"), at("python", "PY-5"), isPaper)).toBe("close")
    expect(curtainWay(at("python", "PYG-1"), HUB, isPaper)).toBe("close")
  })

  it("has none for dark to dark (a card, a step, hub to subject) as before", () => {
    expect(curtainWay(HUB, at("python"), isPaper)).toBeNull()
    expect(curtainWay(at("python"), at("python", "PY-5"), isPaper)).toBeNull()
    expect(curtainWay(at("python", "PY-5"), at("python", "PY-6"), isPaper)).toBeNull()
    expect(curtainWay(at("python", "PY-5"), at("python"), isPaper)).toBeNull()
  })

  it("has none for paper to paper (gate to gate) and none when the place does not change", () => {
    expect(curtainWay(at("python", "PYG-1"), at("python", "PYG-2"), isPaper)).toBeNull()
    expect(curtainWay(at("python", "PYG-1"), at("python", "PYG-1"), isPaper)).toBeNull()
    expect(curtainWay(HUB, HUB, isPaper)).toBeNull()
  })

  it("has none for a gate that has no document, in either direction", () => {
    expect(curtainWay(at("python"), at("python", "PYG-3"), isPaper)).toBeNull()
    expect(curtainWay(at("python", "PYG-3"), at("python"), isPaper)).toBeNull()
  })
})

describe("CURTAIN and gateCurtainSteps: the numbers and the order", () => {
  it("holds the numbers of the plan in ONE table", () => {
    expect(CURTAIN.open).toEqual({ blurMs: 260, fadeMs: 260, revealMs: 320 })
    expect(CURTAIN.close).toEqual({ blurMs: 180, fadeMs: 220, revealMs: 300 })
    expect(CURTAIN).toMatchObject({ dotsAfterMs: 400, giveUpMs: 3000, fontsMs: 700, settleMs: 180, quickMs: 150, frames: 2, paper: "#f4f3f0", dark: "#050407" })
    expect(CURTAIN.blurPx).toEqual([14, 8, 0])
  })

  it("closes faster than it opens in every phase", () => {
    expect(CURTAIN.close.blurMs).toBeLessThan(CURTAIN.open.blurMs)
    expect(CURTAIN.close.fadeMs).toBeLessThan(CURTAIN.open.fadeMs)
    expect(CURTAIN.close.revealMs).toBeLessThan(CURTAIN.open.revealMs)
  })

  it("goes blur, fade, hold, reveal (the owner's order: first blur it, then fade it, then put the content on top)", () => {
    expect(gateCurtainSteps("open", 0)).toEqual([
      { phase: "blur", ms: 260 },
      { phase: "fade", ms: 260 },
      { phase: "hold", ms: null },
      { phase: "reveal", ms: 320 },
    ])
    expect(gateCurtainSteps("close", 1).map((s) => s.phase)).toEqual(["blur", "fade", "hold", "reveal"])
    expect(gateCurtainSteps("close", 1).map((s) => s.ms)).toEqual([180, 220, null, 300])
  })

  it("leaves the blur out at lite level 2: the colour fade only", () => {
    expect(gateCurtainSteps("open", 2).map((s) => s.phase)).toEqual(["fade", "hold", "reveal"])
    expect(CURTAIN.blurPx[2]).toBe(0)
  })
})

// ---- the browser part -------------------------------------------------------------------------------------------------------

let root: HTMLElement
let seen: string[]

function curtains(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-ab-curtain]"))
}
function phase(): string | null {
  return curtains()[0]?.getAttribute("data-phase") ?? null
}
function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = (): void => {}
  const promise = new Promise<void>((r) => {
    resolve = r
  })
  return { promise, resolve }
}
function start(way: CurtainWay, more: Partial<CurtainJob> = {}): { run: ReturnType<typeof playCurtain>; apply: ReturnType<typeof vi.fn>; onDone: ReturnType<typeof vi.fn> } {
  const apply = vi.fn(() => {
    seen.push(`apply (held: ${root.getAttribute(CURTAIN_HELD)}, phase: ${phase()})`)
    return true
  })
  const onDone = vi.fn()
  const run = playCurtain({ way, root, lite: 0, ready: way === "open" ? Promise.resolve() : null, apply, onDone, ...more })
  return { run, apply, onDone }
}
const wait = async (ms: number): Promise<void> => {
  await vi.advanceTimersByTimeAsync(ms)
}

beforeEach(() => {
  vi.useFakeTimers()
  root = document.createElement("main")
  root.className = "ab-learn"
  document.body.appendChild(root)
  seen = []
})

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ""
})

describe("playCurtain: opening", () => {
  it("puts ONE hidden curtain on document.body, outside the screen, and takes it away when it is over", async () => {
    const { onDone } = start("open")
    expect(curtains()).toHaveLength(1)
    const el = curtains()[0] as HTMLElement
    expect(el.parentElement).toBe(document.body)
    expect(root.contains(el)).toBe(false)
    expect(el.getAttribute("aria-hidden")).toBe("true")
    expect(el.getAttribute("data-ab-curtain")).toBe("open")
    expect(Array.from(el.children).map((c) => c.getAttribute("data-ab-cu"))).toEqual(["blur", "fill", "dots"])
    await wait(5000)
    expect(curtains()).toHaveLength(0)
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it("runs the phases in the owner's order at the times of the table: blur, fade, hold, then reveal", async () => {
    start("open")
    expect(phase()).toBe("blur")
    await wait(259)
    expect(phase()).toBe("blur")
    await wait(1)
    expect(phase()).toBe("fade") // 260
    await wait(259)
    expect(phase()).toBe("fade")
    await wait(1)
    expect(phase()).toBe("hold") // 520: the fill is opaque
    await wait(100)
    expect(phase()).toBe("reveal") // the page was put on the screen at 520, two frames later the curtain fades out
  })

  it("puts the new page on the screen only when the paper is opaque, never before, even when the page was ready at once", async () => {
    const { apply } = start("open", { ready: Promise.resolve() })
    await wait(519)
    expect(apply).not.toHaveBeenCalled()
    await wait(1)
    expect(apply).toHaveBeenCalledTimes(1)
  })

  it("puts the new page on the screen only when it is READY, even when the paper is long opaque", async () => {
    const ready = deferred()
    const { apply } = start("open", { ready: ready.promise })
    await wait(1500)
    expect(phase()).toBe("hold")
    expect(apply).not.toHaveBeenCalled()
    ready.resolve()
    await wait(0)
    expect(apply).toHaveBeenCalledTimes(1)
  })

  it("puts the page on the screen anyway after 3 seconds from the press when it never gets ready (the page has its own error line)", async () => {
    const never = deferred()
    const { apply } = start("open", { ready: never.promise })
    await wait(2999)
    expect(apply).not.toHaveBeenCalled()
    await wait(1)
    expect(apply).toHaveBeenCalledTimes(1)
  })

  it("applies UNDER the opaque paper with the arrival held, and lets the arrival go only when the curtain starts to fade out", async () => {
    start("open")
    await wait(520)
    expect(seen).toEqual(["apply (held: held, phase: hold)"])
    expect(root.getAttribute(CURTAIN_HELD)).toBe("held")
    expect(phase()).toBe("hold")
    await wait(100)
    expect(phase()).toBe("reveal")
    expect(root.hasAttribute(CURTAIN_HELD)).toBe(false) // released at the reveal
  })

  it("waits two frames of the screen after the page is on the screen before the reveal", async () => {
    start("open")
    await wait(520)
    expect(phase()).toBe("hold")
    await wait(15)
    expect(phase()).toBe("hold")
    await wait(100)
    expect(phase()).toBe("reveal")
  })

  it("waits for the fonts of the new words, at most 700 ms", async () => {
    const fonts = deferred()
    Object.defineProperty(document, "fonts", { configurable: true, value: { ready: fonts.promise } })
    try {
      start("open")
      await wait(520 + 200)
      expect(phase()).toBe("hold")
      fonts.resolve()
      await wait(0)
      expect(phase()).toBe("reveal")
    } finally {
      delete (document as unknown as { fonts?: unknown }).fonts
    }
  })

  it("does not wait longer than 700 ms for fonts that never come", async () => {
    const never = deferred()
    Object.defineProperty(document, "fonts", { configurable: true, value: { ready: never.promise } })
    try {
      start("open")
      await wait(520 + 120) // the page is on the screen and the frames have passed
      expect(phase()).toBe("hold")
      await wait(520) // 640 ms after the page was put on the screen
      expect(phase()).toBe("hold")
      await wait(120) // 760 ms: past the cap
      expect(phase()).toBe("reveal")
    } finally {
      delete (document as unknown as { fonts?: unknown }).fonts
    }
  })

  it("shows three dots only when the page is slow: 400 ms after the paper is opaque, and takes them away when the page is on the screen", async () => {
    const ready = deferred()
    start("open", { ready: ready.promise })
    await wait(520 + 399)
    expect(curtains()[0]?.hasAttribute("data-dots")).toBe(false)
    await wait(1)
    expect(curtains()[0]?.getAttribute("data-dots")).toBe("on")
    ready.resolve()
    await wait(0)
    expect(curtains()[0]?.hasAttribute("data-dots")).toBe(false)
  })

  it("shows no dots when the page is ready in time", async () => {
    start("open")
    await wait(2000)
    expect(document.querySelector("[data-dots]")).toBeNull()
  })

  // Found by a mutation check (Packet F3f): the dots are asked for 400 ms after the paper is opaque, and a page that was ready at once is on the screen long before that, but waits under the curtain for slow fonts (up to 700 ms). The dots must not come up over a page that is already there.
  it("shows no dots over a page that was ready at once and is waiting for slow fonts (400 ms after the paper is opaque is inside the 700 ms font wait)", async () => {
    const never = deferred()
    Object.defineProperty(document, "fonts", { configurable: true, value: { ready: never.promise } })
    try {
      start("open")
      await wait(520 + 500) // 500 ms after the paper is opaque: the page is on the screen, the fonts are still not here
      expect(phase()).toBe("hold")
      expect(root.hasAttribute(CURTAIN_HELD)).toBe(true) // the page IS on the screen (held), not waiting for itself
      expect(document.querySelector("[data-dots]")).toBeNull()
    } finally {
      delete (document as unknown as { fonts?: unknown }).fonts
    }
  })

  it("takes the real colour of the paper of the page, as the page says it, right after the page is on the screen", async () => {
    const page = document.createElement("div")
    page.setAttribute("data-look", "paper")
    page.style.setProperty("--ab-gp-bg", "#f4f1f9")
    start("open", {
      apply: () => {
        root.appendChild(page)
        return true
      },
    })
    expect(curtains()[0]?.style.getPropertyValue("--ab-cu-fill")).toBe(CURTAIN.paper)
    await wait(520)
    expect(curtains()[0]?.style.getPropertyValue("--ab-cu-fill")).toBe("#f4f1f9")
  })

  it("keeps the neutral paper when the page says nothing about its paper", async () => {
    start("open")
    await wait(600)
    expect(curtains()[0]?.style.getPropertyValue("--ab-cu-fill")).toBe(CURTAIN.paper)
  })

  it("ends 40 ms after the reveal time, and calls onDone once", async () => {
    const { onDone } = start("open")
    await wait(520 + 40) // applied, frames passed
    await wait(1)
    expect(phase()).toBe("reveal")
    await wait(320)
    expect(curtains()).toHaveLength(1)
    await wait(80)
    expect(curtains()).toHaveLength(0)
    expect(onDone).toHaveBeenCalledTimes(1)
  })
})

describe("playCurtain: closing", () => {
  it("is shorter, has no load to wait for, and fades to the dark of the screen", async () => {
    const { apply } = start("close")
    const el = curtains()[0] as HTMLElement
    expect(el.getAttribute("data-ab-curtain")).toBe("close")
    expect(el.style.getPropertyValue("--ab-cu-fill")).toBe(CURTAIN.dark)
    expect(el.style.getPropertyValue("--ab-cu-blur-ms")).toBe("180ms")
    expect(el.style.getPropertyValue("--ab-cu-fade-ms")).toBe("220ms")
    expect(el.style.getPropertyValue("--ab-cu-rev-ms")).toBe("300ms")
    await wait(179)
    expect(phase()).toBe("blur")
    await wait(1)
    expect(phase()).toBe("fade") // 180
    await wait(219)
    expect(apply).not.toHaveBeenCalled()
    await wait(1)
    expect(phase()).toBe("hold") // 400
    expect(apply).toHaveBeenCalledTimes(1)
  })

  it("keeps the colour of the curtain when the dark page is on the screen (nothing to settle)", async () => {
    start("close")
    await wait(600)
    expect(curtains()[0]?.style.getPropertyValue("--ab-cu-fill")).toBe(CURTAIN.dark)
  })
})

describe("playCurtain: the cases that are not the plain run", () => {
  it("lite 2: no blur at all, it starts at the fade", async () => {
    start("open", { lite: 2 })
    expect(phase()).toBe("fade")
    expect(curtains()[0]?.getAttribute("data-lite")).toBe("2")
    expect(curtains()[0]?.style.getPropertyValue("--ab-cu-px")).toBe("0px")
    await wait(260)
    expect(phase()).toBe("hold")
  })

  it("lite 1 blurs less than lite 0", () => {
    start("open", { lite: 1 })
    expect(curtains()[0]?.style.getPropertyValue("--ab-cu-px")).toBe("8px")
  })

  it("puts nothing on the screen and fades out quickly when the newest address is the place that is already shown", async () => {
    const apply = vi.fn(() => false)
    start("open", { apply })
    await wait(520)
    expect(apply).toHaveBeenCalledTimes(1)
    expect(phase()).toBe("reveal")
    expect(root.hasAttribute(CURTAIN_HELD)).toBe(false) // nothing arrives, so nothing is held
    expect(curtains()[0]?.style.getPropertyValue("--ab-cu-rev-ms")).toBe(`${CURTAIN.quickMs}ms`)
    await wait(CURTAIN.quickMs + 50)
    expect(curtains()).toHaveLength(0)
  })

  it("cancel (the screen goes away) applies nothing, removes the curtain and lets go of the held arrival", async () => {
    const { run, apply, onDone } = start("open")
    await wait(100)
    run.cancel()
    expect(curtains()).toHaveLength(0)
    await wait(5000)
    expect(apply).not.toHaveBeenCalled()
    expect(root.hasAttribute(CURTAIN_HELD)).toBe(false)
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it("finishNow (the page is on the screen and a new change comes) ends it at once, held arrival let go", async () => {
    const { run, apply, onDone } = start("open")
    await wait(520)
    expect(apply).toHaveBeenCalledTimes(1)
    expect(run.applied()).toBe(true)
    expect(root.getAttribute(CURTAIN_HELD)).toBe("held")
    run.finishNow()
    expect(curtains()).toHaveLength(0)
    expect(root.hasAttribute(CURTAIN_HELD)).toBe(false)
    await wait(5000)
    expect(apply).toHaveBeenCalledTimes(1)
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it("says applied() is false until the page is on the screen", async () => {
    const ready = deferred()
    const { run } = start("open", { ready: ready.promise })
    await wait(800)
    expect(run.applied()).toBe(false)
    ready.resolve()
    await wait(0)
    expect(run.applied()).toBe(true)
  })

  it("removes the curtain, lets go of the arrival and re-throws when apply breaks (the screen is never left under a curtain that swallows taps)", async () => {
    const apply = vi.fn(() => {
      throw new Error("render broke")
    })
    start("open", { apply })
    await expect(wait(520)).rejects.toThrow("render broke")
    expect(curtains()).toHaveLength(0)
    expect(root.hasAttribute(CURTAIN_HELD)).toBe(false)
  })

  it("multiplies every time by --ab-cu-k of the screen (to look at it slowly), and the curtain gets the same number for the css", async () => {
    root.style.setProperty("--ab-cu-k", "2")
    start("open")
    expect(curtains()[0]?.style.getPropertyValue("--ab-cu-k")).toBe("2")
    await wait(519)
    expect(phase()).toBe("blur")
    await wait(1)
    expect(phase()).toBe("fade") // 2 x 260
    await wait(520)
    expect(phase()).toBe("hold") // 2 x 520
  })

  it("ignores a --ab-cu-k that is not a sensible number", () => {
    for (const bad of ["", "abc", "0", "-3", "500"]) {
      root.style.setProperty("--ab-cu-k", bad)
      expect(slowOf(root), bad).toBe(1)
    }
  })

  it("never writes on the root of the page (html) and leaves nothing behind on body", async () => {
    const before = document.documentElement.outerHTML.replace(/<body[\s\S]*<\/body>/, "")
    start("open")
    await wait(5000)
    expect(document.documentElement.outerHTML.replace(/<body[\s\S]*<\/body>/, "")).toBe(before)
    expect(document.body.querySelectorAll("[data-ab-curtain]")).toHaveLength(0)
    expect(document.body.getAttribute("style")).toBeNull()
  })
})

describe("paperColourOf", () => {
  it("reads --ab-gp-bg of the paper page below the root, and says null when there is no paper page or no value", () => {
    expect(paperColourOf(root)).toBeNull()
    const page = document.createElement("div")
    page.setAttribute("data-look", "paper")
    root.appendChild(page)
    expect(paperColourOf(root)).toBeNull()
    page.style.setProperty("--ab-gp-bg", "  #f4f1f9 ")
    expect(paperColourOf(root)).toBe("#f4f1f9")
  })
})
