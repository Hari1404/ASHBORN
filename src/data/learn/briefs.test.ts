import { describe, expect, it } from "vitest"
import { FROZEN_ITEM_IDS } from "./frozenIds"
import { ITEM_BRIEFS } from "./briefs"

// The longer explanations behind the (i) button of the item card (Packet 12B2). They are DRAFT words: these tests guard the SHAPE, never the words.
describe("ITEM_BRIEFS", () => {
  it("has a brief for every frozen item id, and no other id", () => {
    expect(Object.keys(ITEM_BRIEFS).sort()).toEqual([...FROZEN_ITEM_IDS].sort())
    expect(Object.keys(ITEM_BRIEFS)).toHaveLength(147)
  })

  it("has 4 to 6 sections for every item, each with a title and a text", () => {
    for (const [id, sections] of Object.entries(ITEM_BRIEFS)) {
      expect(sections.length, id).toBeGreaterThanOrEqual(4)
      expect(sections.length, id).toBeLessThanOrEqual(6)
      for (const s of sections) {
        expect(Object.keys(s).sort(), id).toEqual(["t", "x"])
        expect(s.t.trim(), id).not.toBe("")
        expect(s.x.trim(), id).not.toBe("")
      }
    }
  })

  it("marks code with single backticks that close, and holds no code block and no line break (text with < in it, like <class 'int'>, is fine: the card draws text, never HTML)", () => {
    for (const [id, sections] of Object.entries(ITEM_BRIEFS)) {
      for (const s of sections) {
        for (const text of [s.t, s.x]) {
          expect((text.match(/`/g) ?? []).length % 2, id).toBe(0)
          expect(text.includes("```"), id).toBe(false)
          expect(text.includes("\n"), id).toBe(false)
        }
      }
    }
  })

  it("is plain ASCII, the way the other content files are (every other character is a \\u escape in the source)", () => {
    for (const [id, sections] of Object.entries(ITEM_BRIEFS)) {
      for (const s of sections) expect(/^[\x20-\x7e]*$/.test(s.t + s.x), id).toBe(true)
    }
  })
})
