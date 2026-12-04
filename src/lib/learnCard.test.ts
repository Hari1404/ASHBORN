import { describe, expect, it } from "vitest"
import { TIER1_SUBJECTS } from "../data/learn/tier1"
import {
  CARD_NO_NEEDS,
  CARD_NO_TIME,
  COUNT_UP_MS,
  GATE_LAST,
  countUpValue,
  dayWords,
  gateButton,
  gateCard,
  gateTimeLine,
  itemCard,
  needChips,
  sourceBlend,
  splitUses,
  stepBlocks,
  textBlocks,
  timeLine,
  titleSize,
  type CardBlock,
} from "./learnCard"
import { LEARN_INDEX, SEED_ITEM_MINUTES, type LearnFacts } from "./learnRules"
import { gateTagMap } from "./learnView"

// What the item card shows (Packet 12B2), worked out from the real content of Tier 1. The words of the content are not guarded here, only how they are cut and joined.
const allItems = TIER1_SUBJECTS.flatMap((s) => s.regions.flatMap((r) => r.items.map((item) => ({ subject: s.id, item }))))

function stepTexts(block: CardBlock | undefined): string[] {
  if (block === undefined || block.kind !== "steps") throw new Error("not a list of steps")
  return block.items.map((parts) => parts.map((p) => p.text).join(""))
}

describe("countUpValue: the number behind the title counts up", () => {
  it("starts at 0, ends at the number, and never goes past it", () => {
    expect(countUpValue(44, 0)).toBe("0")
    expect(countUpValue(44, COUNT_UP_MS)).toBe("44")
    expect(countUpValue(44, COUNT_UP_MS * 3)).toBe("44")
    expect(countUpValue(44, -50)).toBe("0")
  })

  it("is fast first and slow at the end (an ease out), and only ever goes up", () => {
    expect(Number(countUpValue(100, COUNT_UP_MS / 2))).toBeGreaterThan(50)
    let last = -1
    for (let ms = 0; ms <= COUNT_UP_MS; ms += 20) {
      const v = Number(countUpValue(37, ms))
      expect(v).toBeGreaterThanOrEqual(last)
      expect(Number.isInteger(v)).toBe(true)
      last = v
    }
  })
})

describe("titleSize: the longer the title, the smaller it is drawn", () => {
  it("is normal up to 26 characters, long up to 40 and xl above", () => {
    expect(titleSize("a".repeat(26))).toBe("normal")
    expect(titleSize("a".repeat(27))).toBe("long")
    expect(titleSize("a".repeat(40))).toBe("long")
    expect(titleSize("a".repeat(41))).toBe("xl")
  })
})

describe("textBlocks: paragraphs and code blocks", () => {
  it("cuts paragraphs at a blank line and joins the lines of one paragraph", () => {
    const blocks = textBlocks("First line\nstill the first.\n\nSecond paragraph.")
    expect(blocks.map((b) => b.kind)).toEqual(["p", "p"])
    expect(blocks[0]?.kind === "p" ? blocks[0].parts.map((p) => p.text).join("") : "").toBe("First line still the first.")
  })

  it("makes the part between lines of three backticks a code block, with the language word and the closing line break left out", () => {
    const blocks = textBlocks("Run this:\n\n```python\nx = 1\nprint(x)\n```\n\nThen say what it shows.")
    expect(blocks.map((b) => b.kind)).toEqual(["p", "code", "p"])
    expect(blocks[1]).toEqual({ kind: "code", text: "x = 1\nprint(x)" })
  })

  it("marks code between single backticks as code parts, never as html", () => {
    const [block] = textBlocks("use `range(5)` here")
    expect(block).toEqual({
      kind: "p",
      parts: [
        { text: "use ", code: false },
        { text: "range(5)", code: true },
        { text: " here", code: false },
      ],
    })
  })

  it("gives nothing for an empty text", () => {
    expect(textBlocks("")).toEqual([])
    expect(textBlocks("  \n\n ")).toEqual([])
  })
})

describe("stepBlocks: a check as numbered steps, an answer as a list", () => {
  it("cuts a check at a full stop followed by a capital letter, and drops the last full stop", () => {
    const [block] = stepBlocks("Save a file. Run it. Then say what you see.", true)
    expect(block?.kind === "steps" && block.numbered).toBe(true)
    expect(stepTexts(block)).toEqual(["Save a file", "Run it", "Then say what you see"])
  })

  it("does not cut inside a number or before a small letter", () => {
    const [block] = stepBlocks("Use version 3.12 or e.g. later. Then run it.", true)
    expect(stepTexts(block)).toEqual(["Use version 3.12 or e.g. later", "Then run it"])
  })

  it("cuts an answer at its semicolons, gives each piece a capital letter, and is not numbered", () => {
    const [block] = stepBlocks("the first run shows `A`; the second shows `5`; the third shows `3`", false)
    expect(block?.kind === "steps" && block.numbered).toBe(false)
    expect(stepTexts(block)).toEqual(["The first run shows A", "The second shows 5", "The third shows 3"])
  })

  it("keeps code in a step as code parts", () => {
    const [block] = stepBlocks("Print `range(5)`. Then stop.", true)
    expect(block?.kind === "steps" ? block.items[0]?.some((p) => p.code && p.text === "range(5)") : false).toBe(true)
  })

  it("is one paragraph when the text gives only one piece", () => {
    expect(stepBlocks("Say what it prints.", true).map((b) => b.kind)).toEqual(["p"])
    expect(stepBlocks("just one answer", false).map((b) => b.kind)).toEqual(["p"])
  })

  it("never cuts a text that holds a code block or a blank line: it is paragraphs and code", () => {
    const blocks = stepBlocks("Run this. Then that.\n\n```\nx = 1\n```", true)
    expect(blocks.map((b) => b.kind)).toEqual(["p", "code"])
  })
})

describe("needChips: Needs first", () => {
  it("joins regions of one subject that follow each other with the same reason and strength into one chip", () => {
    const chips = needChips(LEARN_INDEX, "PY-35")
    expect(chips.map((c) => [c.label, c.hard, c.href])).toEqual([
      ["Python A to F", true, "#guide/python"],
      ["Terminal A", true, "#guide/terminal"],
      ["Terminal B", true, "#guide/terminal"],
    ])
  })

  it("keeps regions with different reasons or strength apart, and says a soft one is not hard", () => {
    expect(needChips(LEARN_INDEX, "PY-10").map((c) => [c.label, c.hard])).toEqual([
      ["Python A", true],
      ["Python B", false],
    ])
  })

  it("links a need on an item to that item", () => {
    expect(needChips(LEARN_INDEX, "TM-7").map((c) => [c.label, c.hard, c.href])).toContainEqual(["PY-1", true, "#guide/python/PY-1"])
    expect(needChips(LEARN_INDEX, "LA-5").map((c) => [c.label, c.hard, c.href])).toEqual([["NP-21", false, "#guide/numpy/NP-21"]])
  })

  it("has the reason of the need as words, with code marked", () => {
    const first = needChips(LEARN_INDEX, "PY-35")[0]
    expect(first?.why.map((p) => p.text).join("").length).toBeGreaterThan(0)
  })

  it("is empty for an item with nothing to finish first", () => {
    expect(needChips(LEARN_INDEX, "PY-1")).toEqual([])
    expect(CARD_NO_NEEDS).toBe("Nothing to finish first")
  })
})

describe("itemCard: one item", () => {
  it("works out the head of the card for PY-13", () => {
    const card = itemCard("python", "PY-13")
    expect(card).not.toBeNull()
    expect(card?.code).toBe("PY-13")
    expect(card?.ghost).toBe("13")
    expect(card?.title).toBe("for and range")
    expect(card?.titleSize).toBe("normal")
    expect(card?.subjectName).toBe("Python")
    expect(card?.crumb).toBe("Python \u00b7 region D Loops \u00b7 item 1 of 5")
    expect(card?.position).toBe(13)
    expect(card?.total).toBe(44)
  })

  it("names the item before and after it inside its region, the gate after the last item, and nothing across a region border", () => {
    expect(itemCard("python", "PY-14")).toMatchObject({ prev: "PY-13", next: "PY-15", nextIsGate: false })
    expect(itemCard("python", "PY-13")?.prev).toBeNull()
    expect(itemCard("python", "PY-5")).toMatchObject({ prev: "PY-4", next: "PYG-1", nextIsGate: true })
    expect(itemCard("python", "PY-6")?.prev).toBeNull()
    expect(itemCard("python", "PY-1")?.prev).toBeNull()
    expect(itemCard("prob", "PB-15")).toMatchObject({ next: "PBG-4", nextIsGate: true, position: 15, total: 15 })
  })

  it("greys the arrow to a gate while the gate is locked, and frees it when the items of the region are done", () => {
    const five = ["PY-1", "PY-2", "PY-3", "PY-4", "PY-5"]
    const facts = { items: Object.fromEntries(five.map((id) => [id, { startedDay: "2026-11-01", doneDay: "2026-11-02" }])), regions: {} }
    expect(itemCard("python", "PY-5")).toMatchObject({ next: "PYG-1", nextIsGate: true, nextLocked: true })
    expect(itemCard("python", "PY-5", LEARN_INDEX, facts)).toMatchObject({ next: "PYG-1", nextIsGate: true, nextLocked: false })
    expect(itemCard("python", "PY-4", LEARN_INDEX, facts)).toMatchObject({ next: "PY-5", nextIsGate: false, nextLocked: false })
  })

  it("never leads out of its region: every arrow stays in the region or goes to its gate", () => {
    for (const s of LEARN_INDEX.subjects) {
      for (const r of s.regions) {
        const tag = gateTagMap().byKey.get(r.key)
        for (const item of r.items) {
          const card = itemCard(s.id, item.id)
          const ids = r.items.map((i) => i.id)
          if (card?.prev != null) expect(ids).toContain(card.prev)
          if (card?.next != null) expect([...ids, tag]).toContain(card.next)
        }
      }
    }
  })

  it("makes the page of a gate tag, and nothing for a tag of another subject or an unknown one", () => {
    const gate = gateCard("python", "PYG-1")
    expect(gate).toMatchObject({ id: "PYG-1", code: "PYG-1", ghost: "1", subject: "python", subjectName: "Python", regionKey: "python/A", prev: "PY-5" })
    expect(gate?.crumb.startsWith("Python \u00b7 region A ")).toBe(true)
    expect(gate?.crumb.endsWith(" \u00b7 gate")).toBe(true)
    expect(gateCard("python", "PYG-11")?.ghost).toBe("11")
    expect(gateCard("numpy", "PYG-1")).toBeNull()
    expect(gateCard("python", "PYG-99")).toBeNull()
    expect(gateCard("python", "PY-1")).toBeNull()
  })

  it("fills the gate page: the uses, the task and the hidden answer as steps, the time line, and where the next region is", () => {
    const gate = gateCard("python", "PYG-1")
    expect(gate?.uses.map((u) => u.label)).toEqual(["variables", "arithmetic", "types", "`input`"])
    expect(gate?.uses.map((u) => u.parts.some((p) => p.code))).toEqual([false, false, false, true]) // the word in backticks is drawn as code
    expect(gate?.uses.every((u) => u.href === null)).toBe(true)
    expect(gate?.task[0]).toMatchObject({ kind: "steps", numbered: true })
    expect(stepTexts(gate?.task[0]).length).toBe(2)
    expect(gate?.answer.length).toBeGreaterThan(0)
    expect(gate?.time).toBe("about 60 to 120 min")
    expect(gate?.next).toEqual({ words: "Region B \u00b7 Text", href: "#guide/python/PY-6" })
    expect(gate?.needsNext).toEqual([])
  })

  it("makes a use that is an item (NumPy and pandas name items) a link to that item, and leaves a plain word alone", () => {
    const gate = gateCard("numpy", "NPG-1")
    expect(gate?.uses.map((u) => [u.label, u.href])).toEqual([
      ["NP-2", "#guide/numpy/NP-2"],
      ["NP-3", "#guide/numpy/NP-3"],
      ["NP-4", "#guide/numpy/NP-4"],
    ])
  })

  it("says what the next region needs from other subjects, and drops what the order already gives", () => {
    expect(gateCard("python", "PYG-8")?.needsNext.map((n) => n.label)).toEqual(["Terminal A", "Terminal B"])
    expect(gateCard("prob", "PBG-2")?.needsNext.map((n) => [n.label, n.hard])).toEqual([["NumPy E", false]])
    // Packet F1 (19w): the hard gate PYG-8 needs la/A and PYG-11 needs prob/A, so the gate before each of them says so on its Needs next.
    expect(gateCard("python", "PYG-7")?.needsNext.map((n) => [n.label, n.hard])).toEqual([["Linear algebra A", true]])
    expect(gateCard("python", "PYG-10")?.needsNext.map((n) => [n.label, n.hard])).toEqual([["Probability A", true]])
    expect(gateCard("python", "PYG-6")?.needsNext).toEqual([]) // PYG-6 comes before a region that needs nothing from another subject
  })

  it("says that nothing comes after the last gate of a subject, with no link and nothing to finish first", () => {
    const gate = gateCard("python", "PYG-11")
    expect(gate?.next).toEqual({ words: GATE_LAST, href: null })
    expect(gate?.needsNext).toEqual([])
  })

  it("takes the status of the gate, why it is locked and the day it was passed from the facts", () => {
    const itemsA = Object.fromEntries(
      (LEARN_INDEX.regions.get("python/A")?.itemIds ?? []).map((id) => [id, { startedDay: "2026-11-01", doneDay: "2026-11-02" }]),
    )
    expect(gateCard("python", "PYG-1")).toMatchObject({ status: "locked", reason: "Finish PY-1 to PY-5 first", passedDay: null })
    const open: LearnFacts = { items: itemsA, regions: { "python/A": { startedDay: "2026-11-01", gatePassedDay: null } } }
    expect(gateCard("python", "PYG-1", LEARN_INDEX, open)).toMatchObject({ status: "open", reason: null, passedDay: null })
    const passed: LearnFacts = { items: itemsA, regions: { "python/A": { startedDay: "2026-11-01", gatePassedDay: "2026-11-05" } } }
    expect(gateCard("python", "PYG-1", LEARN_INDEX, passed)).toMatchObject({ status: "passed", reason: null, passedDay: "2026-11-05" })
  })

  it("has a task, an answer and uses for every gate of every subject, and a link only to an item that exists", () => {
    const tags = [...gateTagMap().byTag.keys()]
    expect(tags.length).toBe(36)
    for (const tag of tags) {
      const key = gateTagMap().byTag.get(tag)
      const at = key === undefined ? undefined : LEARN_INDEX.regions.get(key)
      const gate = at === undefined ? null : gateCard(at.subject, tag)
      expect(gate, tag).not.toBeNull()
      expect(gate?.task.length, tag).toBeGreaterThan(0)
      expect(gate?.answer.length, tag).toBeGreaterThan(0)
      expect(gate?.uses.length, tag).toBeGreaterThan(0)
      for (const use of gate?.uses ?? []) if (use.href !== null) expect(LEARN_INDEX.items.has(use.label), tag + " " + use.label).toBe(true)
    }
  })

  it("is null for an unknown item and for an item of another subject", () => {
    expect(itemCard("python", "PY-999")).toBeNull()
    expect(itemCard("numpy", "PY-1")).toBeNull()
  })

  it("draws the title without the backtick marks, and sizes a long one smaller", () => {
    expect(itemCard("python", "PY-5")?.title).toBe("Reading input: input() gives text")
    expect(itemCard("python", "PY-7")?.titleSize).toBe("xl")
  })

  it("has the Coursera lesson of a mapped item and none for an item with no lesson", () => {
    expect(itemCard("python", "PY-13")?.via).toMatchObject({ course: "IBM Python for Data Science, AI and Development", where: "Module 3 \u00b7 3.2 Loops", path: "coursera/ibm-python/m3/3.2" })
    expect(itemCard("python", "PY-5")?.via).toBeNull()
  })

  it("has a Windows note only where the content has one, drawn as blocks", () => {
    expect(itemCard("python", "PY-13")?.windows).toBeNull()
    const windows = itemCard("python", "PY-1")?.windows
    expect(windows?.map((b) => b.kind)).toEqual(["p"])
  })

  it("cuts a check with code blocks into paragraphs and code, never into steps", () => {
    expect(itemCard("python", "PY-31")?.check.map((b) => b.kind)).toEqual(["p", "code", "code", "code", "code", "p"])
  })

  it("cuts the check of PY-13 into two numbered steps and its answer into one paragraph", () => {
    const card = itemCard("python", "PY-13")
    expect(card?.check).toHaveLength(1)
    expect(card?.check[0]?.kind === "steps" && card.check[0].items).toHaveLength(2)
    expect(card?.answer.map((b) => b.kind)).toEqual(["p"])
  })

  it("says only the seed range (a placeholder) when nothing is known about the time: \"No time logged\" is not said without a read", () => {
    const card = itemCard("python", "PY-13")
    expect(card?.time).toBe(`about ${SEED_ITEM_MINUTES.low} to ${SEED_ITEM_MINUTES.high} min`)
    expect(card?.time).not.toContain(CARD_NO_TIME)
    expect(card?.time).toBe(timeLine(null))
  })

  it("carries the longer explanation, with the idea of the region first, or none when the item has no brief", () => {
    const card = itemCard("python", "PY-13")
    expect(card?.brief?.sections).toHaveLength(6)
    expect(card?.brief?.idea.map((p) => p.text).join("")).toMatch(/^[A-Z]/)
    expect(itemCard("python", "PY-13", LEARN_INDEX, undefined, {})?.brief).toBeNull()
    expect(itemCard("python", "PY-13", LEARN_INDEX, undefined, { "PY-13": [] })?.brief).toBeNull()
  })

  it("gives the colour of its subject", () => {
    expect(itemCard("python", "PY-1")?.colour).not.toBe(itemCard("numpy", "NP-1")?.colour)
  })

  it("draws every one of the 147 items: lines, abilities, a check and an answer, and a plain title", () => {
    expect(allItems).toHaveLength(147)
    for (const { subject, item } of allItems) {
      const card = itemCard(subject, item.id)
      expect(card, item.id).not.toBeNull()
      expect(card?.learn.length, item.id).toBeGreaterThan(0)
      expect(card?.ability.length, item.id).toBeGreaterThan(0)
      expect(card?.check.length, item.id).toBeGreaterThan(0)
      expect(card?.answer.length, item.id).toBeGreaterThan(0)
      expect(card?.title.includes("`"), item.id).toBe(false)
      expect(card?.ghost, item.id).toMatch(/^\d+$/)
      expect(card?.brief, item.id).not.toBeNull()
    }
  })
})

describe("timeLine: the time line of the card", () => {
  const range = `about ${SEED_ITEM_MINUTES.low} to ${SEED_ITEM_MINUTES.high} min`

  it("a time that is not known (null) is the range alone", () => {
    expect(timeLine(null)).toBe(range)
  })
  it("0 is a time that was read: it says so, in front of the range", () => {
    expect(timeLine(0)).toBe(`${CARD_NO_TIME} \u00b7 ${range}`)
    expect(timeLine(0)).not.toBe(timeLine(null))
  })
  it("a little time and whole minutes are said in front of the range", () => {
    expect(timeLine(40)).toBe(`Under 1 min logged \u00b7 ${range}`)
    expect(timeLine(42 * 60 + 30)).toBe(`42 min logged \u00b7 ${range}`)
  })
  it("CARD_NO_TIME is the words of the soft warning for nothing logged", () => {
    expect(CARD_NO_TIME).toBe("No time logged")
  })
})

describe("sourceBlend: the bar under the time line (19q)", () => {
  it("says nothing when the time is not known or nothing is logged", () => {
    expect(sourceBlend(null)).toBeNull()
    expect(sourceBlend({ coursera: 0, own: 0, other: 0 })).toBeNull()
    expect(sourceBlend({ coursera: Number.NaN, own: 0, other: 0 })).toBeNull()
  })

  it("is all subject colour for own work only (no Coursera share)", () => {
    expect(sourceBlend({ coursera: 0, own: 600, other: 0 })).toEqual({ kind: "own", coursera: 0, label: "own 10 min" })
  })

  it("is all Coursera for Coursera only", () => {
    expect(sourceBlend({ coursera: 3600, own: 0, other: 0 })).toEqual({ kind: "coursera", coursera: 100, label: "Coursera 60 min" })
  })

  it("is a mix with the Coursera share in whole percent: 60 of 100 minutes is 60", () => {
    expect(sourceBlend({ coursera: 36 * 60, own: 24 * 60, other: 0 })).toEqual({ kind: "mix", coursera: 60, label: "Coursera 36 min \u00b7 own 24 min" })
  })

  it("never lets a mix look pure: a tiny share stays between 1 and 99", () => {
    expect(sourceBlend({ coursera: 1, own: 100000, other: 0 })?.coursera).toBe(1)
    expect(sourceBlend({ coursera: 100000, own: 1, other: 0 })?.coursera).toBe(99)
  })

  it("counts another named source with the subject colour but says it apart", () => {
    const b = sourceBlend({ coursera: 600, own: 0, other: 300 })
    expect(b?.kind).toBe("mix")
    expect(b?.coursera).toBe(67)
    expect(b?.label).toBe("Coursera 10 min \u00b7 other source 5 min")
    expect(sourceBlend({ coursera: 0, own: 0, other: 300 })?.kind).toBe("own")
  })

  it("says under 1 min for seconds below a minute", () => {
    expect(sourceBlend({ coursera: 0, own: 20, other: 0 })?.label).toBe("own under 1 min")
  })
})

// The words and rules of the gate page that are not content (Packet D, DECISIONS_LEARN.md 19u).
describe("the gate page helpers", () => {
  it("cuts the uses at a comma or a semicolon and not inside backticks", () => {
    expect(splitUses("variables, arithmetic, `input`")).toEqual(["variables", "arithmetic", "`input`"])
    expect(splitUses("a; b ,c")).toEqual(["a", "b", "c"])
    expect(splitUses("`f(a, b)`, tuples")).toEqual(["`f(a, b)`", "tuples"])
    expect(splitUses("  ")).toEqual([])
  })

  it("writes a day in words, and gives anything that is not a day back as it was", () => {
    expect(dayWords("2026-12-02")).toBe("2 Dec 2026")
    expect(dayWords("2026-01-15")).toBe("15 Jan 2026")
    expect(dayWords("yesterday")).toBe("yesterday")
    expect(dayWords("2026-13-01")).toBe("2026-13-01")
  })

  it("says the range alone when the time is not known, and the logged time before it when it is", () => {
    expect(gateTimeLine(null)).toBe("about 60 to 120 min")
    expect(gateTimeLine(3600)).toContain("about 60 to 120 min")
    expect(gateTimeLine(3600).startsWith("about")).toBe(false)
  })

  it("has four modes of the Pass button: locked says why, closed asks for the answer, ready asks for a hold, passed is final", () => {
    expect(gateButton("locked", "Finish PY-1 to PY-5 first", null, true)).toEqual({ mode: "locked", label: "Locked", line: "Finish PY-1 to PY-5 first" })
    expect(gateButton("locked", null, null, false).line).toBe("Finish the items first")
    expect(gateButton("open", null, null, false)).toMatchObject({ mode: "closed", label: "Pass this gate", line: "Open the answer first" })
    expect(gateButton("open", null, null, true)).toMatchObject({ mode: "ready", label: "Pass this gate" })
    expect(gateButton("open", null, null, true).line).toContain("cannot be taken back")
    expect(gateButton("passed", null, "2026-11-05", false)).toEqual({ mode: "passed", label: "Gate passed", line: "Passed on 5 Nov 2026" })
    expect(gateButton("passed", null, null, false).line).toBe("A passed gate cannot be taken back")
  })

  it("never lets a locked gate be passed, whether or not the answer was seen", () => {
    expect(gateButton("locked", "x", null, true).mode).toBe("locked")
    expect(gateButton("locked", "x", null, false).mode).toBe("locked")
  })
})
