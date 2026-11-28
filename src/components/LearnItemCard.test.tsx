// @vitest-environment jsdom
import { act, createElement, createRef } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The big title and the less-motion question are stand-ins (their own tests are in LearnTitle.test.tsx and learnMotion.test.ts). The title stand-in shows the props it was given.
vi.mock("@/components/LearnTitle", async () => {
  const { createElement: h } = await import("react")
  return {
    default: (p: { text: string; effect: string; baseMs?: number; still?: boolean }) =>
      h("h1", { id: "title-stub", "data-effect": p.effect, "data-base": String(p.baseMs ?? 0), "data-still": String(p.still ?? false) }, p.text),
  }
})
const motion = vi.hoisted(() => ({ reduced: false }))
vi.mock("@/lib/learnMotion", () => ({ prefersReducedMotion: () => motion.reduced }))

import { TIER1_SUBJECTS } from "@/data/learn/tier1"
import { CARD_NO_NEEDS, CARD_NO_VIA, COUNT_UP_MS, itemCard, type ItemCard } from "@/lib/learnCard"
import { SUBJECT_EFFECT } from "@/lib/learnEffects"
import LearnItemCard, { TITLE_START_MS, type CardEnter } from "./LearnItemCard"

// The item card (Packet 12B2), drawn into jsdom from the real content. What is worked out is tested in learnCard.test.ts; here it is only DRAWN: the places, the two switches, the arrows and the hooks of the motion.
let root: Root | null = null
let container: HTMLElement | null = null

function cardOf(id: string): ItemCard {
  const subject = TIER1_SUBJECTS.find((s) => s.regions.some((r) => r.items.some((i) => i.id === id)))
  const card = subject === undefined ? null : itemCard(subject.id, id)
  if (card === null) throw new Error("no card " + id)
  return card
}

function show(card: ItemCard, enter?: CardEnter): void {
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  const props = { card, backRef: createRef<HTMLAnchorElement>(), ...(enter === undefined ? {} : { enter }) }
  act(() => root?.render(createElement(LearnItemCard, props)))
}

function q<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found = container?.querySelector<T>(selector) ?? null
  if (found === null) throw new Error("not found: " + selector)
  return found
}
function all<T extends HTMLElement = HTMLElement>(selector: string): T[] {
  return Array.from(container?.querySelectorAll<T>(selector) ?? [])
}
function has(selector: string): boolean {
  return (container?.querySelector(selector) ?? null) !== null
}
function click(el: Element): void {
  act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
  })
}
function text(selector: string): string {
  return q(selector).textContent ?? ""
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  motion.reduced = false
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("LearnItemCard: what it draws", () => {
  it("draws the title tile: the code, the title with the effect of the subject, the crumb and Needs first", () => {
    const card = cardOf("PY-13")
    show(card)
    const tile = q(".ab-learn-ctitle")
    expect(tile.dataset.size).toBe("normal")
    expect(tile.querySelector(".ab-learn-ccode")?.textContent).toBe("PY-13")
    expect(tile.querySelector("h1")?.textContent).toBe("for and range")
    expect(tile.querySelector("h1")?.getAttribute("data-effect")).toBe(SUBJECT_EFFECT.python)
    expect(tile.querySelector(".ab-learn-ccrumb")?.textContent).toBe(card.crumb)
    expect(tile.querySelector(".ab-learn-cneedcap")?.textContent).toBe("Needs first")
    expect(all("h1")).toHaveLength(1)
  })

  it("says Nothing to finish first when there is no need", () => {
    show(cardOf("PY-1"))
    expect(text(".ab-learn-cneeds")).toContain(CARD_NO_NEEDS)
    expect(has("a.ab-learn-cneed")).toBe(false)
  })

  it("draws each need as a link to the place that is needed, with its reason, and says a soft one is a hint", () => {
    const card = cardOf("PY-10")
    show(card)
    const chips = all<HTMLAnchorElement>("a.ab-learn-cneed")
    expect(chips.map((c) => c.querySelector("b")?.textContent)).toEqual(["Python A", "Python B"])
    expect(chips.map((c) => c.getAttribute("href"))).toEqual(["#guide/python", "#guide/python"])
    expect(chips.map((c) => c.dataset.hard)).toEqual(["true", "false"])
    expect(chips[0]?.querySelector(".ab-learn-chint")).toBeNull()
    expect(chips[1]?.querySelector(".ab-learn-chint")?.textContent).toBe("hint")
    expect(chips[0]?.textContent).toContain(card.needs[0]?.why.map((p) => p.text).join("") ?? "never")
  })

  it("draws the lines of what you will learn as a numbered list, with code in a code font", () => {
    const card = cardOf("PY-13")
    show(card)
    const lines = all("ol.ab-learn-clines li")
    expect(lines).toHaveLength(card.learn.length)
    expect(lines[0]?.querySelector("code.ab-learn-code")?.textContent).toBe("for i in range(5)")
    expect(text(".ab-learn-clines")).not.toContain("`")
  })

  it("keeps the words of every list line in ONE element, for all items (the lists are grids: loose pieces would each take a cell and break the line apart)", () => {
    // A real browser showed it (Packet 12B2): a line with `code` is several pieces (text, code, text); put straight in a two-column grid, each piece took a cell of its own.
    // jsdom has no layout, so the rule is held here as a shape: every <li> of the lines, the check steps and the answer list has exactly one child, an element, and no loose text next to it.
    const loose = (li: Element): boolean => li.children.length !== 1 || Array.from(li.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "")
    const broken: string[] = []
    let seen = 0
    for (const subject of TIER1_SUBJECTS) {
      for (const region of subject.regions) {
        for (const item of region.items) {
          show(cardOf(item.id))
          click(q(".ab-learn-cbtn"))
          // the lines and the answer list are open now; the check steps are back after a second press
          const first = all(".ab-learn-clines li, .ab-learn-csteps li")
          click(q(".ab-learn-cbtn"))
          const second = all(".ab-learn-clines li, .ab-learn-csteps li")
          for (const li of [...first, ...second]) {
            seen += 1
            if (loose(li)) broken.push(item.id)
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(500)
    expect(Array.from(new Set(broken))).toEqual([])
  }, 60_000) // it draws the 147 cards three times each: about 3 s on a fast machine and 18 s on a slow one, so it gets the long time the other big tests have

  it("draws every ability with an icon of its kind", () => {
    const card = cardOf("PY-13")
    show(card)
    const abilities = all(".ab-learn-cabil li")
    expect(abilities).toHaveLength(card.ability.length)
    expect(abilities.map((li) => li.dataset.kind)).toEqual(card.ability.map((a) => a.kind))
    for (const li of abilities) expect(li.querySelector(".ab-learn-cic svg")).not.toBeNull()
  })

  it("draws where to learn: the Coursera mark, the course, the place and the tags", () => {
    show(cardOf("PY-13"))
    expect(q(".ab-learn-ccm").getAttribute("aria-label")).toBe("Coursera")
    expect(text(".ab-learn-cwhere")).toContain("IBM Python for Data Science, AI and Development")
    expect(text(".ab-learn-cwhere")).toContain("Module 3")
    expect(all(".ab-learn-ctags span").map((t) => t.textContent)).toEqual(["video", "reading", "lab", "quiz"])
  })

  it("says so when no lesson covers the item", () => {
    show(cardOf("PY-5"))
    expect(has(".ab-learn-cwhere")).toBe(false)
    expect(text(".ab-learn-csrc")).toContain(CARD_NO_VIA)
  })

  it("draws other reading as links that open in a new tab without handing over the opener", () => {
    const withReading = TIER1_SUBJECTS.flatMap((s) => s.regions.flatMap((r) => r.items.map((i) => ({ s, i })))).find(({ i }) => (i.src?.length ?? 0) > 0)
    if (withReading === undefined) throw new Error("no item with reading")
    show(cardOf(withReading.i.id))
    const links = all<HTMLAnchorElement>(".ab-learn-cread a")
    expect(links.length).toBe(withReading.i.src?.length)
    for (const a of links) {
      expect(a.getAttribute("target")).toBe("_blank")
      expect(a.getAttribute("rel")).toBe("noopener noreferrer")
    }
  })

  it("draws a Windows note only where there is one", () => {
    show(cardOf("PY-13"))
    expect(has(".ab-learn-cwin")).toBe(false)
    show(cardOf("PY-1"))
    expect(has(".ab-learn-cwin")).toBe(true)
    expect(text(".ab-learn-cwin h2")).toBe("Windows note")
  })

  it("draws the time line", () => {
    const card = cardOf("PY-13")
    show(card)
    expect(text(".ab-learn-cfoot")).toContain("Time")
    expect(text(".ab-learn-ctime")).toBe(card.time)
  })

  it("draws code blocks of a check as code", () => {
    show(cardOf("PY-31"))
    expect(all("pre.ab-learn-cpre")).toHaveLength(4)
  })
})

describe("LearnItemCard: the arrows", () => {
  it("links to the item before and after it, by address", () => {
    show(cardOf("PY-13"))
    expect(q("a[data-step=prev]").getAttribute("href")).toBe("#guide/python/PY-12")
    expect(q("a[data-step=next]").getAttribute("href")).toBe("#guide/python/PY-14")
    expect(text(".ab-learn-pos")).toBe("13 / 44")
  })

  it("draws the arrow that leads nowhere as a disabled mark, not a link", () => {
    show(cardOf("PY-1"))
    const prev = q("[data-step=prev]")
    expect(prev.tagName).toBe("SPAN")
    expect(prev.getAttribute("aria-disabled")).toBe("true")
    expect(prev.hasAttribute("href")).toBe(false)
    expect(q("[data-step=next]").tagName).toBe("A")
    show(cardOf("PB-15"))
    expect(q("[data-step=next]").tagName).toBe("SPAN")
  })

  it("has a way back to the subject", () => {
    show(cardOf("NP-5"))
    const back = q(".ab-learn-back")
    expect(back.getAttribute("href")).toBe("#guide/numpy")
    expect(back.textContent).toBe("\u2190 NumPy")
  })
})

describe("LearnItemCard: the check and the answer", () => {
  it("starts on the check, with the answer not on the page at all", () => {
    show(cardOf("PY-13"))
    expect(text(".ab-learn-ccheck h2")).toBe("The check")
    expect(q(".ab-learn-ccheck").dataset.open).toBe("false")
    expect(q(".ab-learn-cbtn").getAttribute("aria-expanded")).toBe("false")
    expect(q(".ab-learn-cbtn").textContent).toBe("Reveal the answer")
    expect(text(".ab-learn-cqa")).not.toContain("an empty range")
  })

  it("swaps to the answer and back, and says what it is doing on the button", () => {
    show(cardOf("PY-13"))
    click(q(".ab-learn-cbtn"))
    expect(text(".ab-learn-ccheck h2")).toBe("The answer")
    expect(q(".ab-learn-ccheck").dataset.open).toBe("true")
    expect(q(".ab-learn-cbtn").getAttribute("aria-expanded")).toBe("true")
    expect(q(".ab-learn-cbtn").textContent).toBe("Back to the check")
    expect(text(".ab-learn-cqa")).toContain("an empty range")
    expect(text(".ab-learn-cqa")).not.toContain("Print the numbers")
    click(q(".ab-learn-cbtn"))
    expect(text(".ab-learn-ccheck h2")).toBe("The check")
    expect(text(".ab-learn-cqa")).toContain("Print the numbers")
  })

  it("announces the swap politely to a screen reader", () => {
    show(cardOf("PY-13"))
    expect(q(".ab-learn-cqa").getAttribute("aria-live")).toBe("polite")
  })
})

describe("LearnItemCard: the longer explanation (i)", () => {
  it("is a button that opens the brief in place of the lines, and turns into a cross that brings the lines back", () => {
    const card = cardOf("PY-13")
    show(card)
    const info = q(".ab-learn-cinfo")
    expect(info.getAttribute("aria-expanded")).toBe("false")
    expect(info.getAttribute("aria-label")).toBe("Longer explanation of the concepts")
    expect(info.textContent).toBe("i")
    click(info)
    expect(has("ol.ab-learn-clines")).toBe(false)
    expect(all(".ab-learn-cbrief .ab-learn-ch3")).toHaveLength(1 + (card.brief?.sections.length ?? 0))
    expect(all(".ab-learn-cbrief .ab-learn-ch3")[0]?.textContent).toBe("The idea of this region")
    expect(q(".ab-learn-cinfo").getAttribute("aria-expanded")).toBe("true")
    expect(q(".ab-learn-cinfo").getAttribute("aria-label")).toBe("Back to the lines")
    expect(q(".ab-learn-cinfo").textContent).toBe("\u00d7")
    expect(q(".ab-learn-cinfo").dataset.on).toBe("true")
    click(q(".ab-learn-cinfo"))
    expect(has(".ab-learn-cbrief")).toBe(false)
    expect(all("ol.ab-learn-clines li")).toHaveLength(card.learn.length)
  })

  it("has no button when the item has no brief", () => {
    show({ ...cardOf("PY-13"), brief: null })
    expect(has(".ab-learn-cinfo")).toBe(false)
  })

  it("keeps the check and the brief apart: opening one does not move the other", () => {
    show(cardOf("PY-13"))
    click(q(".ab-learn-cinfo"))
    expect(text(".ab-learn-ccheck h2")).toBe("The check")
    click(q(".ab-learn-cbtn"))
    expect(has(".ab-learn-cbrief")).toBe(true)
  })
})

describe("LearnItemCard: the hooks of the motion", () => {
  it("says how it arrives: open by default, or what it is told", () => {
    show(cardOf("PY-13"))
    expect(q(".ab-learn-cardpage").dataset.enter).toBe("open")
    show(cardOf("PY-13"), "step")
    expect(q(".ab-learn-cardpage").dataset.enter).toBe("step")
  })

  it("starts the title letters late for an open (so the move can land first) and at once, still, for a step", () => {
    show(cardOf("PY-13"), "open")
    expect(q("h1").dataset.base).toBe(String(TITLE_START_MS))
    expect(q("h1").dataset.still).toBe("false")
    show(cardOf("PY-13"), "step")
    expect(q("h1").dataset.base).toBe("0")
    expect(q("h1").dataset.still).toBe("true")
  })

  it("gives every tile its place in the order they come in: the bar 0, the five tiles 1 to 4 and 5, the foot 6", () => {
    show(cardOf("PY-1"))
    const place = (el: HTMLElement): string => el.style.getPropertyValue("--ab-learn-n")
    expect(place(q(".ab-learn-cardbar"))).toBe("0")
    const tiles = all<HTMLElement>(".ab-learn-ctile:not(.ab-learn-ctitle)")
    expect(tiles.map(place)).toEqual(["1", "2", "3", "4", "5"])
    expect(place(q(".ab-learn-cfoot"))).toBe("6")
  })

  it("gives every tile the glow, ending with its two layers; the title tile too", () => {
    show(cardOf("PY-1"))
    const tiles = all(".ab-learn-ctile")
    expect(tiles).toHaveLength(6)
    for (const tile of tiles) {
      expect(tile.dataset.spot).toBe("glow")
      expect(tile.lastElementChild?.className).toBe("ab-learn-spe")
      expect(tile.querySelector(".ab-learn-spl")).not.toBeNull()
    }
    show(cardOf("PY-13"))
    expect(all(".ab-learn-ctile")).toHaveLength(5)
  })

  it("marks a tile as touched only after its switch was used, so the first picture does not swap-animate", () => {
    show(cardOf("PY-13"))
    expect(has("[data-touched]")).toBe(false)
    click(q(".ab-learn-cbtn"))
    expect(q(".ab-learn-ccheck").dataset.touched).toBe("true")
    expect(q(".ab-learn-ccheck .ab-learn-cswap")).not.toBeNull()
    click(q(".ab-learn-cinfo"))
    expect(all("[data-touched=true]")).toHaveLength(2)
  })

  it("puts the words that swap in their own box, so the swap can play on them", () => {
    show(cardOf("PY-13"))
    expect(has(".ab-learn-clines.ab-learn-cswap")).toBe(true)
    click(q(".ab-learn-cinfo"))
    expect(has(".ab-learn-cbrief.ab-learn-cswap")).toBe(true)
  })
})

describe("LearnItemCard: the scroll boxes (the size of the tiles)", () => {
  // DECISIONS_LEARN.md 19k. From 900 px wide a tile has ONE shape that does not depend on its words, and what does not fit scrolls inside its tile. The css (the card-view part of learn.css) can only do that if the tile has a
  // shape: under the heading ONE box that takes the height that is left (ab-learn-cscroll), or a list that is that box itself. jsdom has no layout, so these hold the shape of the markup, not the picture.
  const kids = (el: Element): string => Array.from(el.children).map((c) => c.className || c.tagName.toLowerCase()).join(" ")
  const GLOW = "ab-learn-spl ab-learn-spe"

  it("keeps the code, the title, the crumb and Needs first of the title tile in ONE scroll box, with the number and the glow outside it", () => {
    show(cardOf("PY-13"))
    expect(kids(q(".ab-learn-ctitle"))).toBe("ab-learn-cghost ab-learn-cscroll " + GLOW)
    expect(kids(q(".ab-learn-ctitle .ab-learn-cscroll"))).toBe("ab-learn-ccode h1 ab-learn-ccrumb ab-learn-cneeds")
  })

  it("keeps everything under the heading of Where to learn in ONE scroll box: the lesson, its tags and the other reading, or the line that says there is none", () => {
    const withReading = TIER1_SUBJECTS.flatMap((s) => s.regions.flatMap((r) => r.items.map((i) => ({ s, i })))).find(({ i }) => (i.src?.length ?? 0) > 0)
    if (withReading === undefined) throw new Error("no item with reading")
    show(cardOf(withReading.i.id))
    expect(kids(q(".ab-learn-csrc"))).toBe("ab-learn-chead ab-learn-cscroll " + GLOW)
    expect(kids(q(".ab-learn-csrc .ab-learn-cscroll"))).toBe("ab-learn-cwhere ab-learn-ctags ab-learn-cread")
    show(cardOf("PY-5"))
    expect(kids(q(".ab-learn-csrc"))).toBe("ab-learn-chead ab-learn-cscroll " + GLOW)
    expect(text(".ab-learn-csrc .ab-learn-cscroll")).toContain(CARD_NO_VIA)
  })

  it("keeps the words of the Windows note in ONE scroll box under its heading", () => {
    show(cardOf("PY-1"))
    expect(kids(q(".ab-learn-cwin"))).toBe("ab-learn-ch2 ab-learn-cscroll " + GLOW)
    expect(text(".ab-learn-cwin .ab-learn-cscroll")).toContain("Windows")
  })

  it("holds for all items: one scroll box in the title tile and in Where to learn, one in the Windows note where there is one, and the tile of the lines and of the abilities each with their list", () => {
    const broken: string[] = []
    let seen = 0
    for (const subject of TIER1_SUBJECTS) {
      for (const region of subject.regions) {
        for (const item of region.items) {
          show(cardOf(item.id))
          seen += 1
          const hasNote = item.o !== undefined && item.o !== ""
          const shape = [
            kids(q(".ab-learn-ctitle")) === "ab-learn-cghost ab-learn-cscroll " + GLOW,
            kids(q(".ab-learn-csrc")) === "ab-learn-chead ab-learn-cscroll " + GLOW,
            has(".ab-learn-cwin") === hasNote,
            !hasNote || kids(q(".ab-learn-cwin")) === "ab-learn-ch2 ab-learn-cscroll " + GLOW,
            all(".ab-learn-cscroll").length === (hasNote ? 3 : 2),
            kids(q(".ab-learn-clines").parentElement as Element) === "ab-learn-chead ab-learn-clines ab-learn-cswap " + GLOW,
            kids(q(".ab-learn-cabil").parentElement as Element) === "ab-learn-chead ab-learn-cabil " + GLOW,
            kids(q(".ab-learn-cqa").parentElement as Element) === "ab-learn-chead ab-learn-cqa ab-learn-cbtn " + GLOW,
          ]
          if (shape.includes(false)) broken.push(item.id)
        }
      }
    }
    expect(seen).toBeGreaterThanOrEqual(147)
    expect(broken).toEqual([])
  }, 60_000) // it draws the 147 cards once each: about 1 s on a fast machine, more on a slow one, so it gets the long time the other big tests have

  it("makes the lists, the longer explanation and the check scroll boxes themselves, so no wrapper comes between them and their tile or stops their swap", () => {
    show(cardOf("PY-13"))
    expect(has(".ab-learn-ctile > .ab-learn-clines.ab-learn-cswap")).toBe(true)
    expect(has(".ab-learn-ctile > .ab-learn-cabil")).toBe(true)
    expect(has(".ab-learn-ctile > .ab-learn-cqa")).toBe(true)
    click(q(".ab-learn-cinfo"))
    expect(has(".ab-learn-ctile > .ab-learn-cbrief.ab-learn-cswap")).toBe(true)
    expect(has(".ab-learn-clines")).toBe(false)
    click(q(".ab-learn-cbtn"))
    expect(has(".ab-learn-ctile > .ab-learn-cqa")).toBe(true)
    expect(has(".ab-learn-cqa > .ab-learn-cswap")).toBe(true)
  })
})

describe("LearnItemCard: the number behind the title", () => {
  let frames: FrameRequestCallback[] = []
  let now = 0
  beforeEach(() => {
    frames = []
    now = 1000
    vi.spyOn(performance, "now").mockImplementation(() => now)
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal("cancelAnimationFrame", vi.fn())
  })

  function frame(at: number): void {
    const next = frames.shift()
    if (next === undefined) throw new Error("no frame waiting")
    act(() => next(at))
  }

  it("counts up from 0 to the number when the card is opened, and ends on the real number with nothing more waiting", () => {
    show(cardOf("PY-13"), "open")
    expect(text(".ab-learn-cghost")).toBe("0")
    frame(now + 200)
    const mid = Number(text(".ab-learn-cghost"))
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(13)
    frame(now + COUNT_UP_MS + 50)
    expect(text(".ab-learn-cghost")).toBe("13")
    expect(frames).toHaveLength(0)
  })

  it("is hidden from a screen reader", () => {
    show(cardOf("PY-13"))
    expect(q(".ab-learn-cghost").getAttribute("aria-hidden")).toBe("true")
  })

  it("shows the real number at once for a step, with less motion, and for a number below two", () => {
    show(cardOf("PY-13"), "step")
    expect(text(".ab-learn-cghost")).toBe("13")
    motion.reduced = true
    show(cardOf("PY-14"), "open")
    expect(text(".ab-learn-cghost")).toBe("14")
    motion.reduced = false
    show(cardOf("PY-1"), "open")
    expect(text(".ab-learn-cghost")).toBe("1")
    expect(frames).toHaveLength(0)
  })

  it("never shows the old number when the card changes to another item while a count is running", () => {
    show(cardOf("PY-13"), "open")
    expect(text(".ab-learn-cghost")).toBe("0")
    motion.reduced = true
    show(cardOf("PY-20"), "open")
    expect(text(".ab-learn-cghost")).toBe("20")
  })

  it("shows the real number in a browser that has no animation frames", () => {
    vi.stubGlobal("requestAnimationFrame", undefined)
    show(cardOf("PY-13"), "open")
    expect(text(".ab-learn-cghost")).toBe("13")
  })

  it("stops counting when the card is taken away", () => {
    const cancel = vi.fn()
    vi.stubGlobal("cancelAnimationFrame", cancel)
    show(cardOf("PY-13"), "open")
    act(() => root?.unmount())
    root = null
    expect(cancel).toHaveBeenCalled()
  })
})
