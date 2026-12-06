// The margin notes of the hard gates (Packet F3e, DECISIONS_LEARN.md 19z, src/data/learn/gates/gateNotes.ts). What these tests hold: the notes sit on the gates that the owner's file gives them to (2 and 4 to 8) and on no other; every note finds exactly one constraint, in a numbered list of Step 2, and no constraint is found by two notes; the words are plain ASCII with tilts the file's size; and the three small helpers read a list item the way the file does (the first bold words).
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import type { Block, GateDoc, ListItem } from "./gateDoc"
import { GATE_NOTES, STEP_ANIMATION_GATES, leadInOf, noteFor, plainText } from "./gateNotes"

const files = import.meta.glob<GateDoc>("./PYG-*.json", { eager: true, import: "default" })
const DOCS = new Map<string, GateDoc>(Object.values(files).map((d) => [d.tag, d]))

// Every numbered list that stands directly in Step 2 (a list inside a list item is not one of the constraints).
const step2Lists = (doc: GateDoc): Extract<Block, { t: "ol" }>[] => doc.step2.blocks.filter((b): b is Extract<Block, { t: "ol" }> => b.t === "ol")

const COUNTS: Record<string, number> = { "PYG-2": 6, "PYG-4": 9, "PYG-5": 9, "PYG-6": 8, "PYG-7": 8, "PYG-8": 6 }

describe("which gates have margin notes", () => {
  it("are gates 2 and 4 to 8, as in the owner's file, and no other gate", () => {
    expect(Object.keys(GATE_NOTES)).toEqual(["PYG-2", "PYG-4", "PYG-5", "PYG-6", "PYG-7", "PYG-8"])
  })
  it("have as many notes as the file has for that gate", () => {
    for (const [tag, n] of Object.entries(COUNTS)) expect(GATE_NOTES[tag]?.notes.length, tag).toBe(n)
  })
  it("draw gate 2 as handwriting, 4 as stamps, 5 as tape, 6 as chips, 7 as tags and 8 as comments", () => {
    expect(Object.fromEntries(Object.entries(GATE_NOTES).map(([tag, set]) => [tag, set.look]))).toEqual({
      "PYG-2": "hand",
      "PYG-4": "stamp",
      "PYG-5": "tape",
      "PYG-6": "chip",
      "PYG-7": "tag",
      "PYG-8": "comment",
    })
  })
})

describe("which gates have steps that wake", () => {
  it("are gates 2 to 8: every gate that has notes, and gate 3, whose numbers and lines wake with no notes", () => {
    expect([...STEP_ANIMATION_GATES]).toEqual(["PYG-2", "PYG-3", "PYG-4", "PYG-5", "PYG-6", "PYG-7", "PYG-8"])
    for (const tag of Object.keys(GATE_NOTES)) expect(STEP_ANIMATION_GATES.has(tag), tag).toBe(true)
  })
})

describe("every note finds its constraint", () => {
  for (const [tag, set] of Object.entries(GATE_NOTES)) {
    const doc = DOCS.get(tag)
    it(`${tag}: has a gate document`, () => {
      expect(doc, tag).toBeDefined()
    })
    if (doc === undefined) continue
    const items: ListItem[] = step2Lists(doc).flatMap((ol) => ol.li)

    it(`${tag}: each lead is the start of the bold words of exactly one constraint in Step 2`, () => {
      for (const note of set.notes) {
        const found = items.filter((item) => leadInOf(item.x).startsWith(note.lead))
        expect(found.length, `${tag} ${note.lead}`).toBe(1)
      }
    })
    it(`${tag}: no constraint is found by two notes, and noteFor gives each one its own note`, () => {
      for (const item of items) {
        const hits = set.notes.filter((n) => leadInOf(item.x).startsWith(n.lead))
        expect(hits.length, `${tag} ${leadInOf(item.x)}`).toBeLessThanOrEqual(1)
        expect(noteFor(set, item.x)).toBe(hits[0])
      }
    })
    it(`${tag}: every note stands in ONE list (the constraints), in the order of the file`, () => {
      const lists = step2Lists(doc).filter((ol) => ol.li.some((item) => noteFor(set, item.x) !== undefined))
      expect(lists.length).toBe(1)
      const order = (lists[0]?.li ?? []).map((item) => noteFor(set, item.x)).filter((n) => n !== undefined)
      expect(order).toEqual([...set.notes])
    })
  }
})

describe("the words of a note", () => {
  it("are written in the file as plain ASCII (every other character is a \\u escape)", () => {
    const source = readFileSync("src/data/learn/gates/gateNotes.ts", "utf8")
    expect([...source].filter((ch) => ch.charCodeAt(0) > 126)).toEqual([])
  })
  it("are short, a lead is never empty or used twice in a gate, and the only characters beyond ASCII are the times sign and the middle dot of the file", () => {
    for (const [tag, set] of Object.entries(GATE_NOTES)) {
      const leads = set.notes.map((n) => n.lead)
      expect(new Set(leads).size, tag).toBe(leads.length)
      for (const n of set.notes) {
        expect(n.lead.length, `${tag} lead`).toBeGreaterThan(0)
        expect(n.text.length, `${tag} ${n.lead}`).toBeGreaterThan(0)
        expect(n.text.length, `${tag} ${n.lead}`).toBeLessThanOrEqual(30)
        for (const ch of n.lead + n.text) expect("\u00d7\u00b7".includes(ch) || ch.charCodeAt(0) < 127, `${tag} ${n.lead}: ${ch}`).toBe(true)
      }
    }
  })
  it("turn by at most 3 degrees either way, and gate 8 (a gutter comment) does not turn", () => {
    for (const [tag, set] of Object.entries(GATE_NOTES)) {
      for (const n of set.notes) {
        if (tag === "PYG-8") expect(n.tilt, n.lead).toBeUndefined()
        else expect(Math.abs(n.tilt ?? 99), `${tag} ${n.lead}`).toBeLessThanOrEqual(3)
      }
    }
  })
})

describe("the helpers read a list item as the file does", () => {
  it("plainText joins code, bold and italic pieces", () => {
    expect(plainText(["a ", { c: "b" }, { b: ["c ", { i: ["d"] }] }, " e"])).toBe("a bc d e")
  })
  it("leadInOf is the first bold piece, wherever it stands, and empty when there is none", () => {
    expect(leadInOf([{ b: ["One line in."] }, " Read."])).toBe("One line in.")
    expect(leadInOf(["Read ", { b: ["this"] }, " ", { b: ["not this"] }])).toBe("this")
    expect(leadInOf(["no bold words here"])).toBe("")
  })
  it("noteFor gives nothing for an item with no bold words and for no set", () => {
    const set = GATE_NOTES["PYG-2"]
    expect(noteFor(set, ["The code. but not bold"])).toBeUndefined()
    expect(noteFor(undefined, [{ b: ["The code."] }])).toBeUndefined()
    expect(noteFor(set, [{ b: ["The code."] }])?.text).toBe("always CAPITALS")
  })
})
