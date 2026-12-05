// @vitest-environment jsdom
// The page of a hard gate that is READ (Packet F1, DECISIONS_LEARN.md 19w): the real Learn screen, the real documents of PYG-1 to PYG-11, jsdom. What is held: the text arrives when the page is opened (a loading line first), the answer is not mounted until it is opened and is kept once it was,
// the Pass button is the one of Packet D (shut until the answer was opened, a hold passes with the tag, a pass is final, shown at once even before the text is here), no time is drawn in the foot (the owner, 3 Dec 2026), the pulls table is there when the gate pulls something in,
// and a gate with no document keeps the tile page. The moving picture and the big title are stand-ins (their own tests are LearnScene.test.tsx and LearnTitle.test.tsx).
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest"

vi.mock("@/components/LearnScene", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("canvas", { id: "scene-stub" }) }
})
vi.mock("@/components/LearnTitle", async () => {
  const { createElement: h } = await import("react")
  return { default: (p: { text: string; effect: string }) => h("h1", { id: "title-stub", "data-effect": p.effect }, p.text) }
})
const motion = vi.hoisted(() => ({ reduced: true }))
vi.mock("@/lib/learnMotion", () => ({ prefersReducedMotion: () => motion.reduced }))
vi.mock("@/lib/learnGateDoc", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/learnGateDoc")>()
  return { ...real, prefetchGateDoc: vi.fn(real.prefetchGateDoc) }
})

import { LEARN_INDEX, type LearnFacts } from "@/lib/learnRules"
import { HOLD_MS } from "@/lib/learnStart"
import { prefetchGateDoc, resetGateDocCache } from "@/lib/learnGateDoc"
import type { GuideAddress } from "@/lib/screens"
import type { LearnControls } from "@/lib/useLearnState"
import LearnScreen, { type LearnScreenProps } from "./LearnScreen"

const subject = (id: string, item: string | null = null): GuideAddress => ({ subject: id, item })
let root: Root | null = null
let container: HTMLElement | null = null

function show(address: GuideAddress, more: Partial<LearnScreenProps> = {}): void {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(createElement(LearnScreen, { address, onProve: vi.fn(), ...more })))
}
function again(address: GuideAddress, more: Partial<LearnScreenProps> = {}): void {
  act(() => root?.render(createElement(LearnScreen, { address, onProve: vi.fn(), ...more })))
}
// The text of the gate comes from a dynamic import and the page from React.lazy: wait for both, as a person's phone would.
async function settle(): Promise<void> {
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  await act(async () => {
    await Promise.resolve()
  })
}
async function showRead(address: GuideAddress, more: Partial<LearnScreenProps> = {}): Promise<void> {
  show(address, more)
  await settle()
}
function q<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found = container?.querySelector<T>(selector) ?? null
  if (found === null) throw new Error("not found: " + selector)
  return found
}
const all = <T extends HTMLElement = HTMLElement>(selector: string): T[] => Array.from(container?.querySelectorAll<T>(selector) ?? [])
const has = (selector: string): boolean => (container?.querySelector(selector) ?? null) !== null
function click(el: Element): void {
  act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
  })
}

const itemIds = (regionKey: string): readonly string[] => LEARN_INDEX.regions.get(regionKey)?.itemIds ?? []
function doneFacts(ids: readonly string[]): LearnFacts["items"] {
  return Object.fromEntries(ids.map((id) => [id, { startedDay: "2026-11-01", doneDay: "2026-11-02" }]))
}
function gateFacts(done: readonly string[], passedDay: string | null = null): LearnFacts {
  return { items: doneFacts(done), regions: done.length === 0 ? {} : { "python/A": { startedDay: "2026-11-01", gatePassedDay: passedDay } } }
}
type FakeLearn = LearnControls & { gatePass: Mock<LearnControls["gatePass"]> }
function learnOf(facts: LearnFacts, over: Partial<LearnControls> = {}): FakeLearn {
  return {
    state: { serverNowMs: 1, items: [], regions: [] },
    facts,
    loaded: true,
    busy: false,
    problem: null,
    serverNowMs: () => 1,
    start: vi.fn(async () => ({ ok: true as const })),
    done: vi.fn(async () => ({ ok: true as const })),
    undo: vi.fn(async () => ({ ok: true as const })),
    undoStart: vi.fn(async () => ({ ok: true as const })),
    gatePass: vi.fn(async () => ({ ok: true as const })),
    reload: vi.fn(async () => {}),
    ...over,
  } as FakeLearn
}
function pointer(type: string): Event {
  return new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0 })
}
async function hold(): Promise<void> {
  const button = q(".ab-learn-sbbtn")
  await act(async () => {
    button.dispatchEvent(pointer("pointerdown"))
    await vi.advanceTimersByTimeAsync(HOLD_MS + 200)
    button.dispatchEvent(pointer("pointerup"))
  })
}
const button = (): HTMLButtonElement => q<HTMLButtonElement>(".ab-learn-sbbtn")
const words = (): string => q(".ab-learn-sbmain").textContent ?? ""
const hint = (): string => q(".ab-learn-sbhint").textContent ?? ""
const reveal = (): void => click(q(".ab-gate-ans .ab-gate-abtn"))

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  motion.reduced = true
  resetGateDocCache()
  vi.mocked(prefetchGateDoc).mockClear()
  window.location.hash = ""
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  window.location.hash = ""
})

describe("the gate page that is read: what is on it", () => {
  it("says it is loading the gate while the text is on its way, with the bar and the foot already there", () => {
    show(subject("python", "PYG-1"), { learn: learnOf(gateFacts(itemIds("python/A"))) })
    expect(q(".ab-learn-gpage").dataset.read).toBe("loading")
    expect(q(".ab-learn-gwait").textContent).toBe("Loading the gate\u2026")
    expect(has(".ab-gate")).toBe(false)
    expect(has(".ab-learn-back")).toBe(true)
    expect(has(".ab-learn-sbbtn")).toBe(true)
  })

  // Since Packet F3 all eleven gates have the paper look: the head of the page is the hero (src/components/LearnGateHero.tsx), not the dark title tile with the big animated title.
  it("reads PYG-1 down ONE column: the hero with the hard title, the two steps, no grid of tiles", async () => {
    await showRead(subject("python", "PYG-1"))
    expect(q(".ab-learn-gpage").dataset.read).toBe("ready")
    expect(q(".ab-learn-gpage").dataset.look).toBe("paper")
    expect(has(".ab-learn-cgrid")).toBe(false)
    expect(has(".ab-learn-gwait")).toBe(false)
    expect(has("#title-stub")).toBe(false)
    expect(has(".ab-learn-ctitle")).toBe(false)
    expect(q(".ab-learn-ghead .ab-gh .ab-gh-title").textContent).toBe("Parking meter")
    expect(q(".ab-gate").dataset.gate).toBe("PYG-1")
    expect(all(".ab-gate-step").map((s) => s.textContent)).toEqual(["Step 1", "Step 2"])
    expect(all(".ab-gate-sec h2").map((h) => h.textContent)).toEqual(["Step 1The small task", "Step 2A pay station that never prints 25:55", "The answerReveal the answer"])
    expect(q(".ab-gate-sec").textContent).toContain("Write a program that reads a temperature")
  })

  // The paper page has no crumb and no arrows in the bar (back button only); the tag is in the eyebrow of the hero. The id chips (PY-1 ...) come from the document ("uses"), the word chips from the region.
  it("keeps the tag, the Uses chips and After this gate from the region and the document; the bar has the back button only", async () => {
    await showRead(subject("python", "PYG-1"))
    expect(q(".ab-gh-eye .ab-gh-tag").textContent).toBe("PYG-1")
    expect(has(".ab-learn-ccrumb")).toBe(false)
    expect(has(".ab-learn-ctitle")).toBe(false)
    expect(all(".ab-gh-uses .ab-gh-chip[data-kind=id]").map((c) => c.textContent)).toEqual(["PY-1", "PY-2", "PY-3", "PY-4", "PY-5"])
    expect(q(".ab-gh-uses .ab-gh-chip[data-kind=id]").getAttribute("href")).toBe("#guide/python/PY-1")
    expect(all(".ab-gh-uses .ab-gh-chip[data-kind=word]").map((c) => c.textContent)).toEqual(["variables", "arithmetic", "types", "input"])
    expect(q(".ab-learn-cnext .ab-learn-cnextlink").getAttribute("href")).toBe("#guide/python/PY-6")
    expect(has("a[data-step=prev]")).toBe(false)
    expect(has("a[data-step=next]")).toBe(false)
    expect(Array.from(q(".ab-learn-cardbar").children).map((c) => c.className)).toEqual(["ab-learn-back", "ab-learn-sp"])
  })

  it("says no time at all in the foot: the Pass button and nothing else, on a gate that is read and on the old tile page (the owner, 3 Dec 2026)", async () => {
    // The foot is drawn only with the learn state (GateFoot draws nothing without it), so the page is given one: a test that looked for no time on a page with no foot would hold nothing.
    const foot = (): HTMLElement => {
      expect(has(".ab-learn-cfoot .ab-learn-sbbtn")).toBe(true)
      return q(".ab-learn-cfoot")
    }
    const noTime = (): void => {
      expect(has(".ab-learn-ctime")).toBe(false)
      expect(has(".ab-learn-cap")).toBe(false)
      expect(foot().textContent).not.toMatch(/\bmin\b|minute|\btime\b/i)
      expect(Array.from(foot().children).map((c) => c.className)).toEqual(["ab-learn-sp", "ab-learn-sb"])
    }
    await showRead(subject("python", "PYG-1"), { learn: learnOf(gateFacts(itemIds("python/A"))) })
    noTime()
    again(subject("python", "PYG-8"), { learn: learnOf(gateFacts(itemIds("python/A"))) })
    await settle()
    noTime()
    again(subject("numpy", "NPG-1"), { learn: learnOf({ items: {}, regions: {} }) })
    await settle()
    expect(has(".ab-learn-cgrid")).toBe(true)
    noTime()
  })

  it("has a table of what the gate pulls in only when it pulls something: PYG-1 none, PYG-3 two rows", async () => {
    await showRead(subject("python", "PYG-1"))
    expect(all(".ab-gate-h2").some((h) => h.textContent === "Pulls in")).toBe(false)
    again(subject("python", "PYG-3"))
    await settle()
    expect(all(".ab-gate-h2")[0]?.textContent).toBe("Pulls in")
    const rows = all(".ab-gate-sec:first-child tbody tr")
    expect(rows.map((r) => r.querySelector("td")?.textContent)).toEqual(["Python A", "Python B"])
    expect(rows[0]?.children[1]?.textContent).toBe("PY-2, PY-3, PY-4, PY-5")
    expect(q(".ab-gate-tw").getAttribute("role")).toBe("region")
    expect(q(".ab-gate-tw").tabIndex).toBe(0)
  })

  it("draws a block of code as ONE piece of text in a pre, with its indentation, and a piece of inline code as the code pill of the item card", async () => {
    await showRead(subject("python", "PYG-8"))
    const first = q("pre.ab-gate-pre code")
    expect(first.textContent).toContain("def count_vowels(text):\n    n = 0\n    for ch in text:")
    expect(first.children.length).toBe(0)
    expect(has(".ab-gate .ab-learn-code")).toBe(true)
    expect(q(".ab-gate .ab-learn-code").tagName).toBe("CODE")
  })

  it("keeps the reading column inside its own article and gives it a name for a screen reader", async () => {
    await showRead(subject("python", "PYG-2"))
    expect(q("article.ab-gate").getAttribute("aria-label")).toBe("The gate Registration desk")
    for (const section of all(".ab-gate-sec")) expect(section.getAttribute("aria-labelledby")).not.toBeNull()
  })
})

describe("the gate page that is read: the answer", () => {
  it("does not mount the answer until it is opened once, then keeps it mounted and only hides it", async () => {
    await showRead(subject("python", "PYG-1"))
    expect(has(".ab-gate-answer")).toBe(false)
    expect(q(".ab-gate-ans .ab-gate-ah").textContent).toBe("Reveal the answer")
    expect(q(".ab-gate-ans .ab-gate-abtn").getAttribute("aria-expanded")).toBe("false")
    expect(q(".ab-gate-ans .ab-gate-abtn").hasAttribute("aria-controls")).toBe(false)
    reveal()
    expect(q(".ab-gate-answer").hasAttribute("hidden")).toBe(false)
    expect(q(".ab-gate-ans .ab-gate-ah").textContent).toBe("Hide the answer")
    expect(q(".ab-gate-ans .ab-gate-abtn").getAttribute("aria-expanded")).toBe("true")
    expect(q(".ab-gate-ans .ab-gate-abtn").getAttribute("aria-controls")).toBe(q(".ab-gate-answer").id)
    expect(q(".ab-gate-ans").dataset.open).toBe("true")
    reveal()
    expect(q(".ab-gate-answer").hasAttribute("hidden")).toBe(true)
    expect(q(".ab-gate-ans .ab-gate-ah").textContent).toBe("Reveal the answer")
    reveal()
    expect(q(".ab-gate-answer").hasAttribute("hidden")).toBe(false)
  })

  it("opens with the short answer of today's task (from tier1.ts), then the answer of the gate from the document", async () => {
    await showRead(subject("python", "PYG-1"))
    reveal()
    const labels = all(".ab-gate-answer .ab-gate-label").map((l) => l.textContent)
    expect(labels[0]).toBe("Step 1: the short answer")
    expect(labels[1]).toBe("Step 2: the gate")
    expect(labels.slice(2)).toEqual(["Check numbers", "What a good answer shows", "If you are stuck (open only then)"])
    const text = q(".ab-gate-answer").textContent ?? ""
    expect(text).toContain("212.0, 32.0, -40.0")
    expect(text).toContain("There is no single answer to type in")
    expect(text).toContain("expires 01:55")
  })

  it("has no answer text anywhere on the page before the answer is opened (the text of the answer is not in the document tree at all)", async () => {
    await showRead(subject("python", "PYG-1"))
    const before = container?.textContent ?? ""
    expect(before).not.toContain("expires 01:55")
    expect(before).not.toContain("There is no single answer to type in")
    expect(before).not.toContain("212.0")
  })

  // Packet F3 put a scene (103 elements on PYG-9) and a hero (26) on every page, open or closed, so the old ratio (closed < 0.6 of open) no longer says what is true: it was 0.640. What is held is the behaviour itself: while the answer is closed there is NO answer node (not one mounted and hidden), and opening it adds at least the answer's own elements (the node and everything in it).
  it("mounts no answer node at all while it is closed, and opening it adds the whole answer, on the biggest gate too", async () => {
    await showRead(subject("python", "PYG-9"))
    const closed = container?.querySelectorAll("*").length ?? 0
    expect(has(".ab-gate-answer")).toBe(false)
    reveal()
    const open = container?.querySelectorAll("*").length ?? 0
    const answer = 1 + q(".ab-gate-answer").querySelectorAll("*").length
    expect(answer).toBeGreaterThan(100) // the biggest gate has a real answer: a stub would make the next line empty
    expect(open - closed).toBeGreaterThanOrEqual(answer)
  })
})

describe("the gate page that is read: the Pass button (the one of Packet D)", () => {
  it("shows a locked gate shut and says why, and the text can still be read", async () => {
    const learn = learnOf(gateFacts(itemIds("python/A").slice(0, 2)))
    await showRead(subject("python", "PYG-1"), { learn })
    expect(has(".ab-gate")).toBe(true)
    expect(words()).toBe("Locked")
    expect(hint()).toBe("Finish PY-3 to PY-5 first")
    expect(button().disabled).toBe(true)
    reveal() // looking at the answer does not open a locked gate
    expect(words()).toBe("Locked")
    vi.useFakeTimers()
    await hold()
    expect(learn.gatePass).not.toHaveBeenCalled()
  })

  it("keeps an open gate shut until the answer has been opened once, then a hold passes it with the tag of the gate", async () => {
    const learn = learnOf(gateFacts(itemIds("python/A")))
    await showRead(subject("python", "PYG-1"), { learn })
    vi.useFakeTimers()
    expect(words()).toBe("Pass this gate")
    expect(hint()).toBe("Open the answer first")
    expect(button().disabled).toBe(true)
    await hold()
    expect(learn.gatePass).not.toHaveBeenCalled()
    reveal()
    expect(hint()).toContain("Hold to pass")
    expect(button().disabled).toBe(false)
    await hold()
    expect(learn.gatePass.mock.calls).toEqual([["PYG-1"]])
  })

  it("keeps the gate ready after the answer is hidden again: it was seen", async () => {
    await showRead(subject("python", "PYG-1"), { learn: learnOf(gateFacts(itemIds("python/A"))) })
    reveal()
    reveal()
    expect(q(".ab-gate-answer").hasAttribute("hidden")).toBe(true)
    expect(button().disabled).toBe(false)
  })

  it("claims a pass only when the facts say so: after the write the button still says Pass this gate, and says passed when the facts do", async () => {
    const learn = learnOf(gateFacts(itemIds("python/A")))
    await showRead(subject("python", "PYG-1"), { learn })
    vi.useFakeTimers()
    reveal()
    await hold()
    expect(learn.gatePass).toHaveBeenCalledTimes(1)
    expect(words()).toBe("Pass this gate")
    again(subject("python", "PYG-1"), { learn: learnOf(gateFacts(itemIds("python/A"), "2026-12-02")) })
    expect(words()).toBe("Gate passed")
    expect(hint()).toBe("Passed on 2 Dec 2026")
  })

  it("shows a passed gate as final at once, before its text has even arrived, and a hold on it writes nothing", async () => {
    const learn = learnOf(gateFacts(itemIds("python/A"), "2026-11-05"))
    show(subject("python", "PYG-1"), { learn })
    expect(q(".ab-learn-gpage").dataset.read).toBe("loading")
    expect(words()).toBe("Gate passed")
    expect(hint()).toBe("Passed on 5 Nov 2026")
    await settle()
    vi.useFakeTimers()
    expect(words()).toBe("Gate passed")
    await hold()
    expect(learn.gatePass).not.toHaveBeenCalled()
  })

  it("says why in the hint when the database refuses, and leaves the gate ready to try again", async () => {
    const learn = learnOf(gateFacts(itemIds("python/A")), { gatePass: vi.fn(async () => ({ ok: false as const, kind: "NO_CONNECTION" as const, text: "No connection. The screen shows what was saved last." })) })
    await showRead(subject("python", "PYG-1"), { learn })
    vi.useFakeTimers()
    reveal()
    await hold()
    expect(hint()).toBe("No connection. The screen shows what was saved last.")
    expect(words()).toBe("Pass this gate")
    expect(button().disabled).toBe(false)
  })

  it("makes a new page for the next gate: the answer opened on the first one is not carried over", async () => {
    const items = doneFacts(LEARN_INDEX.subjects.find((s) => s.id === "python")?.regions.flatMap((r) => r.items.map((i) => i.id)) ?? [])
    const learn = learnOf({ items, regions: {} })
    await showRead(subject("python", "PYG-1"), { learn })
    reveal()
    expect(button().disabled).toBe(false)
    again(subject("python", "PYG-2"), { learn })
    await settle()
    expect(q("[data-card]").dataset.card).toBe("PYG-2")
    expect(has(".ab-gate-answer")).toBe(false)
    expect(hint()).toBe("Open the answer first")
    expect(button().disabled).toBe(true)
  })

  it("shows the words of a failed read of the database under the foot", async () => {
    await showRead(subject("python", "PYG-1"), { learn: learnOf(gateFacts(itemIds("python/A")), { loaded: false, problem: "No connection. The screen shows what was saved last." }) })
    reveal()
    expect(button().disabled).toBe(true)
    expect(q(".ab-learn-cproblem").textContent).toBe("No connection. The screen shows what was saved last.")
  })
})

describe("the gates that have no document, and the way to a gate", () => {
  it("keep the page of tiles (the gates of NumPy, pandas, probability and the rest are not written yet)", async () => {
    await showRead(subject("numpy", "NPG-1"))
    expect(has(".ab-learn-cgrid")).toBe(true)
    expect(has(".ab-learn-gpage")).toBe(false)
    expect(has(".ab-gate")).toBe(false)
    expect(q(".ab-learn-ctask h2").textContent).toBe("The task")
  })

  it("starts the fetch of the text of a gate when the LAST item of its region is opened, and for no other item", async () => {
    await showRead(subject("python", "PY-4"))
    expect(vi.mocked(prefetchGateDoc).mock.calls.every(([tag]) => tag === null)).toBe(true)
    again(subject("python", "PY-5"))
    expect(vi.mocked(prefetchGateDoc)).toHaveBeenLastCalledWith("PYG-1")
    again(subject("python", "PY-9"))
    expect(vi.mocked(prefetchGateDoc)).toHaveBeenLastCalledWith("PYG-2")
  })

  it("opens a gate whose text was fetched early with the text in the first picture (no loading line)", async () => {
    await showRead(subject("python", "PY-5"))
    await act(async () => {
      await vi.waitFor(async () => {
        const mod = await import("@/lib/learnGateDoc")
        expect(mod.gateDocLoaded("PYG-1")).not.toBeNull()
      })
    })
    again(subject("python", "PYG-1"))
    expect(q(".ab-learn-gpage").dataset.read).toBe("ready") // in the very first picture: the text was there already (a gate not fetched early says "loading" here, see the first test)
    await settle() // only the page chunk (React.lazy) can still be on its way
    expect(has(".ab-gate")).toBe(true)
    expect(has(".ab-learn-gwait")).toBe(false)
  })
})
