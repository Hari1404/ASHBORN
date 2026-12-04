// The contents list of a paper gate (Packet F2, DECISIONS_LEARN.md 19y): which entry is current. The function is pure; the page that draws the list is src/components/LearnGateFrame.tsx (its own test is LearnGateFrame.test.tsx).
import { describe, expect, it } from "vitest"
import { currentEntry } from "./gateRail"

describe("currentEntry: the last entry whose top has passed the line", () => {
  it("is none before the first entry has reached the line", () => {
    expect(currentEntry([300, 900, 1500, 2400], 230, false)).toBe(-1)
  })

  it("is the first entry once it has passed, and moves on one by one", () => {
    expect(currentEntry([100, 900, 1500, 2400], 230, false)).toBe(0)
    expect(currentEntry([-600, 120, 700, 1600], 230, false)).toBe(1)
    expect(currentEntry([-1400, -800, 200, 1000], 230, false)).toBe(2)
  })

  it("counts an entry whose top is exactly on the line", () => {
    expect(currentEntry([-500, 230, 900, 1200], 230, false)).toBe(1)
    expect(currentEntry([-500, 231, 900, 1200], 230, false)).toBe(0)
  })

  it("is the last passed entry when all of them are behind, short of the end", () => {
    expect(currentEntry([-900, -700, -400, -50], 230, false)).toBe(3)
    expect(currentEntry([-900, -700, -400, 10], 230, false)).toBe(3)
  })

  it("is the LAST entry at the end of the page, even if a short last section never reached the line", () => {
    expect(currentEntry([-3000, -2000, -900, 420], 230, true)).toBe(3)
    expect(currentEntry([300, 900, 1500, 2400], 230, true)).toBe(3)
  })

  it("passes over an entry whose place is not on the page (yet): a column that arrives late has none", () => {
    expect(currentEntry([null, null, null, null], 230, false)).toBe(-1)
    expect(currentEntry([-300, null, null, null], 230, false)).toBe(0)
    expect(currentEntry([-300, 100, null, 900], 230, false)).toBe(1)
    expect(currentEntry([null, -50, 400, null], 230, false)).toBe(1)
  })

  it("has no current entry for no entries at all", () => {
    expect(currentEntry([], 230, false)).toBe(-1)
    expect(currentEntry([], 230, true)).toBe(-1)
  })
})
