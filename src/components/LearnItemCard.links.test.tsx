// @vitest-environment jsdom
import { act, createElement, createRef } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

// Same stand-ins as LearnItemCard.test.tsx: the big title and the less-motion question.
vi.mock("@/components/LearnTitle", async () => {
  const { createElement: h } = await import("react")
  return { default: (p: { text: string }) => h("h1", { id: "title-stub" }, p.text) }
})
vi.mock("@/lib/learnMotion", () => ({ prefersReducedMotion: () => true }))

import { TIER1_SUBJECTS } from "@/data/learn/tier1"
import { itemCard, READING_KIND_WORDS } from "@/lib/learnCard"
import { LEARN_INDEX, NO_FACTS } from "@/lib/learnRules"
import LearnItemCard from "./LearnItemCard"

// The links on the item card (Hari, 7 Dec): the Coursera course name goes to the course page, every reading shows what it is, and every outside link asks first.
let root: Root | null = null
let container: HTMLElement | null = null

function show(id: string): void {
  const subject = TIER1_SUBJECTS.find((s) => s.regions.some((r) => r.items.some((i) => i.id === id)))
  const card = subject === undefined ? null : itemCard(subject.id, id, LEARN_INDEX, NO_FACTS)
  if (card === null) throw new Error("no card " + id)
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(createElement(LearnItemCard, { card, backRef: createRef<HTMLAnchorElement>() })))
}
const tile = () => container?.querySelector<HTMLElement>(".ab-learn-csrc") as HTMLElement
function click(el: Element): MouseEvent {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true })
  act(() => {
    el.dispatchEvent(event)
  })
  return event
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
  document.body.innerHTML = ""
})

describe("Where to learn: the links", () => {
  it("makes the Coursera course name and the lesson words one link to the lesson's module", () => {
    show("PY-13")
    const course = tile().querySelector<HTMLAnchorElement>("a.ab-learn-ccourse")
    expect(course?.getAttribute("href")).toBe("https://www.coursera.org/learn/python-for-applied-data-science-ai/home/module/3")
    expect(course?.querySelector("b")?.textContent).toBe("IBM Python for Data Science, AI and Development")
    // Hari, 10 Dec: a click on the lesson words did nothing; they are inside the link now.
    expect(course?.querySelector("small")?.textContent).toContain("Module 3")
    expect(course?.getAttribute("target")).toBe("_blank")
    expect(course?.getAttribute("rel")).toBe("noopener noreferrer")
  })

  it("goes to the right course page for Linear algebra and for Probability", () => {
    show("LA-1")
    expect(tile().querySelector("a.ab-learn-ccourse")?.getAttribute("href")).toBe("https://www.coursera.org/learn/machine-learning-linear-algebra")
    act(() => root?.unmount())
    container?.remove()
    show("PB-1")
    expect(tile().querySelector("a.ab-learn-ccourse")?.getAttribute("href")).toBe("https://www.coursera.org/learn/machine-learning-probability-and-statistics")
  })

  it("has no course link for an item with no Coursera lesson, and says so", () => {
    show("PY-5")
    expect(tile().querySelector("a.ab-learn-ccourse")).toBeNull()
    expect(tile().querySelector(".ab-learn-cnone")).not.toBeNull()
  })

  it("shows the kind of every reading in front of its link, and docs for a reading that has none", () => {
    show("PY-13")
    // The words come from the data of the item (a video, pages of notes, and the old docs link that has no kind), in the order of the data.
    const readings = TIER1_SUBJECTS.flatMap((s) => s.regions.flatMap((r) => r.items)).find((i) => i.id === "PY-13")?.src ?? []
    const kinds = [...tile().querySelectorAll<HTMLElement>(".ab-learn-cread .ab-learn-ckind")].map((k) => k.textContent)
    expect(kinds.length).toBeGreaterThan(0)
    expect(kinds).toEqual(readings.map((r) => READING_KIND_WORDS[r.kind ?? "docs"]))
  })

  it("asks before leaving, for the course and for a reading, and opens nothing on its own", () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null)
    show("PY-13")
    const links = [...tile().querySelectorAll<HTMLAnchorElement>("a")]
    expect(links.length).toBeGreaterThanOrEqual(2)
    for (const link of links) {
      expect(click(link).defaultPrevented).toBe(true)
      expect(document.querySelectorAll(".ab-leave-box")).toHaveLength(1)
      expect(document.querySelector(".ab-leave-url")?.textContent).toBe(link.getAttribute("href"))
      click(document.querySelector<HTMLButtonElement>(".ab-leave-no") as HTMLButtonElement)
      expect(document.querySelector(".ab-leave-box")).toBeNull()
    }
    expect(openSpy).not.toHaveBeenCalled()
    openSpy.mockRestore()
  })
})
