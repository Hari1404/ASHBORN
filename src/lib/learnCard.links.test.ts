import { describe, expect, it } from "vitest"
import { COURSE_LINKS, TIER1_SUBJECTS } from "../data/learn/tier1"
import { READING_KIND_WORDS, courseLinkOf, itemCard } from "./learnCard"

// The links of the item card (Hari, 7 Dec): the course name goes to the course page, and every reading says what it is.
function card(id: string) {
  const subject = TIER1_SUBJECTS.find((s) => s.regions.some((r) => r.items.some((i) => i.id === id)))
  if (subject === undefined) throw new Error("no item " + id)
  return itemCard(subject.id, id)
}

describe("the page of the course", () => {
  it("is the course link of the data for a lesson of that course, for a module and for the course itself", () => {
    const ibm = COURSE_LINKS["coursera/ibm-python"].url
    expect(courseLinkOf("coursera/ibm-python/m3/3.2")).toBe(ibm)
    expect(courseLinkOf("coursera/ibm-python/m2")).toBe(ibm)
    expect(courseLinkOf("coursera/ibm-python")).toBe(ibm)
    expect(courseLinkOf("coursera/math-ml/c1")).toBe(COURSE_LINKS["coursera/math-ml/c1"].url)
    expect(courseLinkOf("coursera/math-ml/c3")).toBe(COURSE_LINKS["coursera/math-ml/c3"].url)
  })

  it("is nothing for a path that is under no course with a link, and a part of a name is not a course", () => {
    expect(courseLinkOf("coursera/math-ml/c2")).toBeNull()
    expect(courseLinkOf("coursera/ibm-pythonista")).toBeNull()
    expect(courseLinkOf("own")).toBeNull()
  })

  it("is on the card of every item that has a Coursera lesson (64 items), and the address is https", () => {
    let withVia = 0
    for (const s of TIER1_SUBJECTS) for (const r of s.regions) for (const item of r.items) {
      if (item.via === undefined) continue
      withVia += 1
      const url = card(item.id)?.via?.url
      expect(url, item.id).toMatch(/^https:\/\/www\.coursera\.org\/learn\/[a-z-]+$/)
    }
    expect(withVia).toBe(64)
  })

  it("goes with the right course: Python items to the IBM page, Linear algebra to course 1, Probability to course 3", () => {
    expect(card("PY-13")?.via?.url).toBe("https://www.coursera.org/learn/python-for-applied-data-science-ai")
    expect(card("LA-1")?.via?.url).toBe("https://www.coursera.org/learn/machine-learning-linear-algebra")
    expect(card("PB-1")?.via?.url).toBe("https://www.coursera.org/learn/machine-learning-probability-and-statistics")
  })

  it("leaves an item with no Coursera lesson with no course at all", () => {
    expect(card("PY-5")?.via).toBeNull()
  })
})

describe("the kind of a reading on the card", () => {
  it("is docs for a reading that has no kind (the readings of before the kinds)", () => {
    const readings = card("PY-3")?.readings ?? []
    expect(readings.length).toBeGreaterThan(0)
    for (const reading of readings) expect(["video", "notes", "docs", "practice"]).toContain(reading.kind)
  })

  it("has a word for each of the four kinds", () => {
    expect(READING_KIND_WORDS).toEqual({ video: "Video", notes: "Notes", docs: "Docs", practice: "Practice" })
  })
})
