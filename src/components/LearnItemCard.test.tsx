// @vitest-environment jsdom
import { act, createElement, createRef } from "react"
import { createRoot, type Root } from "react-dom/client"
import { readFileSync } from "node:fs"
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
import { LEARN_INDEX, NO_FACTS, type LearnFacts } from "@/lib/learnRules"
import LearnItemCard, { TITLE_START_MS, type CardEnter } from "./LearnItemCard"

// The item card (Packet 12B2), drawn into jsdom from the real content. What is worked out is tested in learnCard.test.ts; here it is only DRAWN: the places, the two switches, the arrows and the hooks of the motion.
let root: Root | null = null
let container: HTMLElement | null = null

function cardOf(id: string, facts: LearnFacts = NO_FACTS): ItemCard {
  const subject = TIER1_SUBJECTS.find((s) => s.regions.some((r) => r.items.some((i) => i.id === id)))
  const card = subject === undefined ? null : itemCard(subject.id, id, LEARN_INDEX, facts)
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

  it("draws a Windows note only where there is one, as a button in the bar and never as a tile", () => {
    show(cardOf("PY-13"))
    expect(has(".ab-learn-cwinbtn")).toBe(false)
    expect(all(".ab-learn-ctile").length).toBe(5)
    show(cardOf("PY-1"))
    expect(q(".ab-learn-cardbar").contains(q(".ab-learn-cwinbtn"))).toBe(true)
    expect(all(".ab-learn-ctile").length).toBe(5)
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
  it("links to the item before and after it inside its region, by address", () => {
    show(cardOf("PY-14"))
    expect(q("a[data-step=prev]").getAttribute("href")).toBe("#guide/python/PY-13")
    expect(q("a[data-step=next]").getAttribute("href")).toBe("#guide/python/PY-15")
    expect(q("a[data-step=next]").getAttribute("aria-label")).toBe("Next item")
    expect(text(".ab-learn-pos")).toBe("14 / 44")
  })

  it("leads from the last item of a region to its gate once the gate is open, and calls that arrow Gate", () => {
    const five = ["PY-1", "PY-2", "PY-3", "PY-4", "PY-5"]
    show(cardOf("PY-5", { items: Object.fromEntries(five.map((id) => [id, { startedDay: "2026-11-01", doneDay: "2026-11-02" }])), regions: {} }))
    expect(q("a[data-step=next]").getAttribute("href")).toBe("#guide/python/PYG-1")
    expect(q("a[data-step=next]").getAttribute("aria-label")).toBe("Gate")
  })

  it("draws the arrow to a locked gate as a greyed mark, not a link, and says it is locked", () => {
    show(cardOf("PY-5"))
    const next = q("[data-step=next]")
    expect(next.tagName).toBe("SPAN")
    expect(next.getAttribute("aria-disabled")).toBe("true")
    expect(next.hasAttribute("href")).toBe(false)
    expect(next.getAttribute("aria-label")).toBe("Gate, locked")
  })

  it("draws the arrow that leads nowhere as a disabled mark, not a link", () => {
    show(cardOf("PY-1"))
    const prev = q("[data-step=prev]")
    expect(prev.tagName).toBe("SPAN")
    expect(prev.getAttribute("aria-disabled")).toBe("true")
    expect(prev.hasAttribute("href")).toBe(false)
    expect(q("[data-step=next]").tagName).toBe("A")
    show(cardOf("PY-6"))
    expect(q("[data-step=prev]").tagName).toBe("SPAN")
    expect(q("[data-step=prev]").hasAttribute("href")).toBe(false)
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

  it("gives every tile its place in the order they come in: the bar 0, the four tiles 1 to 4, the foot 6 (the foot keeps the time it always had on the items without a Windows note)", () => {
    for (const id of ["PY-1", "PY-13"]) {
      show(cardOf(id))
      const place = (el: HTMLElement): string => el.style.getPropertyValue("--ab-learn-n")
      expect(place(q(".ab-learn-cardbar"))).toBe("0")
      const tiles = all<HTMLElement>(".ab-learn-ctile:not(.ab-learn-ctitle)")
      expect(tiles.map(place)).toEqual(["1", "2", "3", "4"])
      expect(place(q(".ab-learn-cfoot"))).toBe("6")
    }
  })

  it("gives every tile the glow, ending with its two layers; the title tile too", () => {
    for (const id of ["PY-1", "PY-13"]) {
      show(cardOf(id))
      const tiles = all(".ab-learn-ctile")
      expect(tiles).toHaveLength(5)
      for (const tile of tiles) {
        expect(tile.dataset.spot).toBe("glow")
        expect(tile.lastElementChild?.className).toBe("ab-learn-spe")
        expect(tile.querySelector(".ab-learn-spl")).not.toBeNull()
      }
    }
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

  it("holds for all items: the same five tiles, one scroll box in the title tile and in Where to learn, the Windows note as a closed button only where there is one, and the tile of the lines and of the abilities each with their list", () => {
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
            all(".ab-learn-ctile").length === 5,
            has(".ab-learn-cwinbtn") === hasNote,
            has(".ab-learn-cwinpop") === false,
            all(".ab-learn-cscroll").length === 2,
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

describe("LearnItemCard: the Windows note (the red ! button)", () => {
  // DECISIONS_LEARN.md 19l. The note is no tile: a red ! button in the bar opens a small card. jsdom has no layout and no :hover, so these hold the switches (the mouse, a click, a touch, Escape, a press outside, the focus) and the markup, not the picture.
  const kids = (el: Element): string => Array.from(el.children).map((c) => c.className || c.tagName.toLowerCase()).join(" ")
  const noteOf = (id: string): string => {
    const block = cardOf(id).windows?.[0]
    if (block === undefined || block.kind !== "p") throw new Error("no one-paragraph note on " + id)
    return block.parts.map((part) => part.text).join("")
  }
  // React makes its pointer enter and leave from the pointerover and pointerout events, and reads pointerType from them.
  function pointer(el: Element, type: "pointerover" | "pointerout" | "pointerdown", pointerType = "mouse"): void {
    const event = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperty(event, "pointerType", { value: pointerType })
    act(() => {
      el.dispatchEvent(event)
    })
  }
  function key(name: string): void {
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }))
    })
  }
  function focusOut(el: Element, to: Element | null): void {
    act(() => {
      el.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: to }))
    })
  }
  const button = (): HTMLButtonElement => q<HTMLButtonElement>(".ab-learn-cwinbtn")
  const open = (): boolean => has(".ab-learn-cwinpop")

  it("is a round button in the bar, in the group at its right end between the space and the position, with the name Windows note, and nothing is shown at first", () => {
    show(cardOf("PY-1"))
    expect(kids(q(".ab-learn-cardbar"))).toBe("ab-learn-back ab-learn-sp ab-learn-barend")
    expect(kids(q(".ab-learn-barend"))).toBe("ab-learn-cwinwrap ab-learn-cap ab-learn-pos ab-learn-sq ab-learn-sq")
    expect(button().type).toBe("button")
    expect(button().getAttribute("aria-label")).toBe("Windows note")
    expect(button().getAttribute("aria-expanded")).toBe("false")
    expect(button().hasAttribute("aria-controls")).toBe(false)
    expect(open()).toBe(false)
    show(cardOf("PY-13"))
    expect(kids(q(".ab-learn-cardbar"))).toBe("ab-learn-back ab-learn-sp ab-learn-barend")
    expect(kids(q(".ab-learn-barend"))).toBe("ab-learn-cap ab-learn-pos ab-learn-sq ab-learn-sq")
  })

  it("opens on a click, names itself Windows note, shows the words of the note and hangs from the bar, not from the grid", () => {
    show(cardOf("PY-1"))
    click(button())
    expect(open()).toBe(true)
    const pop = q(".ab-learn-cwinpop")
    expect(button().getAttribute("aria-expanded")).toBe("true")
    expect(button().getAttribute("aria-controls")).toBe(pop.id)
    expect(button().getAttribute("data-on")).toBe("true")
    expect(pop.getAttribute("role")).toBe("group")
    expect(document.getElementById(pop.getAttribute("aria-labelledby") ?? "")?.textContent).toBe("Windows note")
    expect(text(".ab-learn-cwinbody")).toBe(noteOf("PY-1"))
    expect(pop.closest(".ab-learn-cardbar")).not.toBeNull()
    expect(pop.closest(".ab-learn-cgrid")).toBeNull()
    expect(all(".ab-learn-ctile").length).toBe(5)
  })

  it("closes on the next click", () => {
    show(cardOf("PY-1"))
    click(button())
    click(button())
    expect(open()).toBe(false)
    expect(button().getAttribute("aria-expanded")).toBe("false")
    click(button())
    expect(open()).toBe(true)
  })

  it("is shown while the mouse is over the button or the note, and goes when the mouse leaves", () => {
    show(cardOf("PY-1"))
    pointer(button(), "pointerover")
    expect(open()).toBe(true)
    pointer(q(".ab-learn-cwinbody"), "pointerover")
    expect(open()).toBe(true)
    pointer(q(".ab-learn-cwinbody"), "pointerout")
    expect(open()).toBe(false)
  })

  it("stays when the mouse leaves after a click, until it is closed", () => {
    show(cardOf("PY-1"))
    pointer(button(), "pointerover")
    click(button())
    pointer(button(), "pointerout")
    expect(open()).toBe(true)
    click(button())
    expect(open()).toBe(false)
  })

  it("is not opened by a touch alone: the tap is the click, and a touch that leaves does not close it", () => {
    show(cardOf("PY-1"))
    pointer(button(), "pointerover", "touch")
    expect(open()).toBe(false)
    click(button())
    expect(open()).toBe(true)
    pointer(button(), "pointerout", "touch")
    expect(open()).toBe(true)
  })

  it("closes with Escape first: the note takes the key, so the screen does not also leave the card", () => {
    const leaked = vi.fn()
    window.addEventListener("keydown", leaked)
    try {
      show(cardOf("PY-1"))
      key("Escape")
      expect(leaked).toHaveBeenCalledTimes(1)
      click(button())
      key("Escape")
      expect(open()).toBe(false)
      expect(leaked).toHaveBeenCalledTimes(1)
      key("Escape")
      expect(leaked).toHaveBeenCalledTimes(2)
      pointer(button(), "pointerover")
      expect(open()).toBe(true)
      key("Escape")
      expect(open()).toBe(false)
      expect(leaked).toHaveBeenCalledTimes(2)
    } finally {
      window.removeEventListener("keydown", leaked)
    }
  })

  it("lets other keys through while it is open", () => {
    const seen = vi.fn()
    window.addEventListener("keydown", seen)
    try {
      show(cardOf("PY-1"))
      click(button())
      key("ArrowRight")
      expect(seen).toHaveBeenCalledTimes(1)
      expect(open()).toBe(true)
    } finally {
      window.removeEventListener("keydown", seen)
    }
  })

  it("closes on a press outside, and stays on a press inside the button or the note", () => {
    show(cardOf("PY-1"))
    click(button())
    pointer(q(".ab-learn-cwinbody"), "pointerdown")
    pointer(button(), "pointerdown")
    expect(open()).toBe(true)
    pointer(q(".ab-learn-ctitle"), "pointerdown")
    expect(open()).toBe(false)
  })

  it("closes when the focus goes to another control, and stays when it goes nowhere (a press on the words of the note)", () => {
    show(cardOf("PY-1"))
    click(button())
    focusOut(button(), null)
    expect(open()).toBe(true)
    focusOut(button(), q(".ab-learn-back"))
    expect(open()).toBe(false)
  })

  it("is closed again when the screen gives the card a new key, which it does for each item", () => {
    const card = cardOf("PY-1")
    show(card)
    click(button())
    expect(open()).toBe(true)
    act(() => root?.render(createElement(LearnItemCard, { key: "another-item", card, backRef: createRef<HTMLAnchorElement>() })))
    expect(open()).toBe(false)
  })

  it("takes its listeners away when it closes and when the card goes", () => {
    const add = vi.spyOn(window, "addEventListener")
    const remove = vi.spyOn(window, "removeEventListener")
    show(cardOf("PY-1"))
    click(button())
    // only the note's own listener counts: it is the one on window, for keydown, in the capture phase (true)
    const own = (calls: ReadonlyArray<ReadonlyArray<unknown>>): number => calls.filter((call) => call[0] === "keydown" && call[2] === true).length
    expect(own(add.mock.calls)).toBe(1)
    click(button())
    expect(own(remove.mock.calls)).toBe(1)
    click(button())
    act(() => root?.unmount())
    root = null
    expect(own(remove.mock.calls)).toBe(2)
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

describe("LearnItemCard: the bar and the Menu button (DECISIONS_LEARN.md 19v)", () => {
  // The Menu button is fixed at the top right and was drawn over the arrows of the bar. The fix is in the css (learn.css, the card-view part), which jsdom cannot draw: these tests hold the shape of the markup that the css needs (ONE group at the right end of the bar) and the text of the rules. The picture itself was measured in Chromium (CONNECTIONS.md C92, Check by hand).

  it("keeps the count and both arrows (and the Windows note where there is one) in ONE group at the right end of the bar, with the back button and the space before it", () => {
    for (const id of ["PY-1", "PY-13"]) {
      show(cardOf(id))
      const bar = q(".ab-learn-cardbar")
      expect(Array.from(bar.children).map((c) => c.className)).toEqual(["ab-learn-back", "ab-learn-sp", "ab-learn-barend"])
      const group = q(".ab-learn-barend")
      expect(group.parentElement).toBe(bar)
      expect(group.querySelectorAll(".ab-learn-sq").length).toBe(2)
      expect(group.querySelector(".ab-learn-pos")).not.toBeNull()
      expect(bar.querySelectorAll(".ab-learn-sq").length).toBe(2)
      expect(bar.querySelectorAll(".ab-learn-pos").length).toBe(1)
    }
    show(cardOf("PY-1"))
    expect(q(".ab-learn-barend").contains(q(".ab-learn-cwinwrap"))).toBe(true)
    expect(q(".ab-learn-cwinwrap").parentElement).toBe(q(".ab-learn-barend"))
  })

  it("keeps the group when an arrow is dead: the first item of a region has no ‹ and still has both squares in the group", () => {
    show(cardOf("PY-1"))
    expect(all(".ab-learn-barend .ab-learn-sq").map((a) => a.getAttribute("data-step"))).toEqual(["prev", "next"])
    expect(q("[data-step=prev]").tagName).toBe("SPAN")
  })

  describe("the css", () => {
    const css = readFileSync("src/learn.css", "utf8").replace(/\r\n/g, "\n")
    // The tag lines are built here, not written out: check-tags would read a written-out tag line in this file as a tag of this file.
    const tagLine = (name: string, edge: "START" | "END"): string => "/* " + "AB" + ":" + name + ":" + edge + " */"
    const block = css.slice(css.indexOf(tagLine("LEARN.CARD-VIEW", "START")), css.indexOf(tagLine("LEARN.CARD-VIEW", "END")))
    const rule = (text: string, selector: string): string => {
      const at = text.indexOf("\n" + selector + " {")
      return at < 0 ? "" : text.slice(at + 1, text.indexOf("}", at) + 1)
    }
    const phoneStart = block.indexOf("@media (max-width: 599px) {")
    const phone = block.slice(phoneStart, block.indexOf("\n}\n", phoneStart))
    const CLEAR = "padding-right: max(0px, 96px - max(0px, (100vw - 1320px) / 2));"

    it("has the card-view part of the file in one piece", () => {
      expect(block.length).toBeGreaterThan(1000)
      expect(phoneStart).toBeGreaterThan(0)
    })

    it("keeps the right end of the bar 96 px free, less what a wide window gives by itself, so the arrows stop left of the Menu button", () => {
      expect(rule(block, ".ab-learn-cardbar")).toContain(CLEAR)
    })

    it("works the 96 px and the 1320 px out of the files it depends on: the page is 1320 px wide at most, the page has 18 px at its sides, and the Menu button has 24 px of padding at the right (menu.css)", () => {
      expect(rule(block, ".ab-learn-cardpage")).toContain("max-width: 1320px;")
      expect(css).toMatch(/\.ab-learn-page \{[^}]*padding: max\(16px, env\(safe-area-inset-top\)\) 18px 40px;/)
      const menuCss = readFileSync("src/menu.css", "utf8").replace(/\r\n/g, "\n")
      expect(menuCss).toMatch(/\.ab-menu \.sm-scope \.staggered-menu-header \{[^}]*padding: 20px 24px;/)
    })

    it("makes the group a row of its own that does not shrink, and gives it no position (the Windows note hangs from the bar)", () => {
      const group = rule(block, ".ab-learn-barend")
      expect(group).toContain("display: flex;")
      expect(group).toContain("flex: none;")
      expect(group).toContain("align-items: center;")
      expect(group).toContain("gap: 10px;")
      expect(group).not.toContain("position")
      expect(rule(block, ".ab-learn-cardbar")).toContain("position: relative;")
    })

    it("on a phone puts the group on a second row, to the right, and reserves nothing at the end of the bar", () => {
      expect(phoneStart).toBeGreaterThan(0)
      const bar = rule(phone, "  .ab-learn-cardbar").replace(/\n  /g, "\n")
      expect(bar).toContain("flex-wrap: wrap;")
      expect(bar).toContain("padding-right: 0;")
      const group = rule(phone, "  .ab-learn-barend").replace(/\n  /g, "\n")
      expect(group).toContain("flex: 0 0 100%;")
      expect(group).toContain("justify-content: flex-end;")
    })

    it("lets the phone rule win by coming after the rule it overrides", () => {
      expect(block.indexOf(CLEAR)).toBeGreaterThan(0)
      expect(phoneStart).toBeGreaterThan(block.indexOf(CLEAR))
    })
  })
})
