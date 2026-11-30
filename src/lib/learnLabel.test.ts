import { describe, expect, it } from "vitest"
import { FROZEN_GATE_TAGS, FROZEN_REGION_KEYS } from "../data/learn/frozenIds"
import {
  GATE_LABEL_SHAPE,
  ITEM_ID_SHAPE,
  LEARN_KINDS,
  REGION_KEY_SHAPE,
  gateRegionKey,
  isEmptyLearnLabel,
  learnLabelLine,
  learnLabelProblems,
  learnSourceLine,
  parseWhat,
  sessionLabelKind,
  whatText,
  type LearnKind,
  type LearnLabel,
} from "./learnLabel"

// These tests say what DECISIONS_LEARN.md 19a, 19b, 19g and 19o decided: two answers and a kind (first, review or redo), one
// label per session (Q5), the gate written as its tag (gate:PYG-4), and the lines of the tap line drawn in preview P1.

// A label with a what gets the kind first unless a test says otherwise; a label with no what has no kind (the database wants it so).
const label = (what: string | null, via: string | null, kind: LearnKind | null = what === null ? null : "first"): LearnLabel => ({ what, via, kind })
// The parts of a line are joined by a middle dot. Written as an escape so that this file stays plain ASCII.
const line = (...parts: string[]) => parts.join(" \u00b7 ")

describe("the shapes", () => {
  it("are written as decided", () => {
    expect(ITEM_ID_SHAPE.source).toBe("^[A-Z]{2}-[0-9]{1,3}$")
    expect(GATE_LABEL_SHAPE.source).toBe("^[A-Z]{2}G-[0-9]{1,2}$")
    expect(REGION_KEY_SHAPE.source).toBe("^[a-z]{2,12}\\/[A-Z0-9-]{1,6}$")
  })

  it("keep a gate label and a region key apart: each refuses the other", () => {
    expect(GATE_LABEL_SHAPE.test("PYG-4")).toBe(true)
    expect(GATE_LABEL_SHAPE.test("python/D")).toBe(false)
    expect(REGION_KEY_SHAPE.test("python/D")).toBe(true)
    expect(REGION_KEY_SHAPE.test("PYG-4")).toBe(false)
  })

  it("accept every frozen gate tag and every frozen region key", () => {
    for (const tag of FROZEN_GATE_TAGS) expect(GATE_LABEL_SHAPE.test(tag), tag).toBe(true)
    for (const key of FROZEN_REGION_KEYS) expect(REGION_KEY_SHAPE.test(key), key).toBe(true)
  })

  it("name the three kinds", () => {
    expect([...LEARN_KINDS]).toEqual(["first", "review", "redo"])
  })
})

describe("the region of a gate tag", () => {
  it("is the region key at the same place of the frozen lists", () => {
    expect(gateRegionKey("PYG-4")).toBe("python/D")
    expect(gateRegionKey("NPG-1")).toBe("numpy/NP-A")
    expect(gateRegionKey("TMG-2")).toBe("terminal/TB")
    expect(gateRegionKey("LAG-3")).toBe("la/C")
    expect(FROZEN_GATE_TAGS).toHaveLength(FROZEN_REGION_KEYS.length)
    FROZEN_GATE_TAGS.forEach((tag, at) => expect(gateRegionKey(tag), tag).toBe(FROZEN_REGION_KEYS[at]))
  })

  it("is null for a tag that is not one of the 36", () => {
    for (const tag of ["PYG-12", "ZZG-1", "PY-4", "python/D", "pyg-4", ""]) expect(gateRegionKey(tag), tag).toBeNull()
  })
})

describe("what he is working on", () => {
  it("reads an item", () => {
    expect(parseWhat("item:PY-13")).toEqual({ kind: "item", id: "PY-13" })
    expect(parseWhat("item:NP-4")).toEqual({ kind: "item", id: "NP-4" })
    expect(parseWhat("item:PD-25")).toEqual({ kind: "item", id: "PD-25" })
  })

  it("reads a gate by its tag", () => {
    expect(parseWhat("gate:PYG-4")).toEqual({ kind: "gate", tag: "PYG-4" })
    expect(parseWhat("gate:NPG-1")).toEqual({ kind: "gate", tag: "NPG-1" })
    expect(parseWhat("gate:PYG-11")).toEqual({ kind: "gate", tag: "PYG-11" })
  })

  it("refuses everything else", () => {
    const bad = ["", "item:", "item:py-13", "item:PY-1234", "item:PY13", "item:PY-", "gate:python/D", "gate:numpy/NP-A", "gate:", "gate:PYG", "gate:PYG-", "gate:PYG-123", "gate:pyg-4", "gate:PY-4", "gate:PYX-4", "task:PY-1", "PY-13", " item:PY-13"]
    for (const t of bad) expect(parseWhat(t), JSON.stringify(t)).toBeNull()
    expect(parseWhat(null)).toBeNull()
    expect(parseWhat(5)).toBeNull()
  })

  it("writes back what it read", () => {
    for (const t of ["item:PY-13", "gate:PYG-4", "gate:NPG-1"]) {
      const w = parseWhat(t)
      expect(w).not.toBeNull()
      expect(whatText(w!)).toBe(t)
    }
  })
})

describe("the shape problems of a label", () => {
  it("finds none in a good label", () => {
    expect(learnLabelProblems(label("item:PY-2", "coursera/ibm-python/m1/1.3"))).toEqual([])
    expect(learnLabelProblems(label(null, "coursera/ibm-python/m4"))).toEqual([])
    expect(learnLabelProblems(label(null, null))).toEqual([])
    expect(learnLabelProblems(label("gate:PYG-4", "own", "review"))).toEqual([])
    expect(learnLabelProblems(label("item:PY-2", "own", "redo"))).toEqual([])
  })

  it("finds a bad what and a bad source", () => {
    expect(learnLabelProblems(label("PY-2", "own"))).toEqual(["bad what: PY-2"])
    expect(learnLabelProblems(label("gate:python/D", "own"))).toEqual(["bad what: gate:python/D"])
    expect(learnLabelProblems(label("item:PY-2", "Own Practice"))).toEqual(["bad source: Own Practice"])
    expect(learnLabelProblems(label("x", "Y"))).toHaveLength(2)
  })

  it("wants a kind exactly when there is a what (the database checks the same)", () => {
    expect(learnLabelProblems(label("item:PY-2", "own", null))).toEqual(["missing kind"])
    expect(learnLabelProblems(label(null, "own", "first"))).toEqual(["kind without what"])
    expect(learnLabelProblems(label(null, null, "review"))).toEqual(["kind without what"])
  })

  it("finds a kind that is not one of the three", () => {
    const odd = { what: "item:PY-2", via: null, kind: "again" } as unknown as LearnLabel
    expect(learnLabelProblems(odd)).toEqual(["bad kind: again"])
  })

  it("does not check that the item or the source exists", () => {
    expect(learnLabelProblems(label("item:ZZ-999", "nothing/here"))).toEqual([])
  })
})

describe("one label per session (Q5)", () => {
  it("is none, a timer tag, or a learn label", () => {
    expect(sessionLabelKind(null, label(null, null))).toBe("none")
    expect(sessionLabelKind("tag-1", label(null, null))).toBe("timer")
    expect(sessionLabelKind(null, label("item:PY-2", "own"))).toBe("learn")
    expect(sessionLabelKind(null, label(null, "coursera/ibm-python/m4"))).toBe("learn")
    expect(sessionLabelKind(null, label("item:PY-2", "own", "review"))).toBe("learn")
    expect(sessionLabelKind(null, label("item:PY-2", "own", "redo"))).toBe("learn")
    expect(sessionLabelKind(null, label("gate:PYG-4", null))).toBe("learn")
  })

  it("is invalid with a timer tag and a learn label together", () => {
    expect(sessionLabelKind("tag-1", label("item:PY-2", "own"))).toBe("invalid")
    expect(sessionLabelKind("tag-1", label(null, "own"))).toBe("invalid")
    expect(sessionLabelKind("tag-1", label(null, null, "review"))).toBe("invalid")
  })

  it("is invalid when a shape is wrong, or the kind and the what do not go together", () => {
    expect(sessionLabelKind(null, label("PY-2", "own"))).toBe("invalid")
    expect(sessionLabelKind(null, label("gate:python/D", "own"))).toBe("invalid")
    expect(sessionLabelKind(null, label("item:PY-2", "own", null))).toBe("invalid")
    expect(sessionLabelKind(null, label(null, "own", "first"))).toBe("invalid")
  })

  it("knows an empty label", () => {
    expect(isEmptyLearnLabel(label(null, null))).toBe(true)
    expect(isEmptyLearnLabel(label(null, null, "review"))).toBe(false)
    expect(isEmptyLearnLabel(label(null, "own"))).toBe(false)
  })
})

describe("the lines of the tap line (preview P1)", () => {
  it("reads the six cases, the gate by its tag, the review and the redo", () => {
    expect(learnLabelLine(label("item:PY-13", "own"))).toBe(line("PY-13", "own practice"))
    expect(learnLabelLine(label("item:PY-2", "coursera/ibm-python/m1/1.3"))).toBe(line("PY-2", "via Coursera IBM Python 1.3"))
    expect(learnLabelLine(label(null, "coursera/ibm-python/m4"))).toBe(line("No item", "via Coursera IBM Python, module 4"))
    expect(learnLabelLine(label("gate:PYG-4", "own"))).toBe(line("Gate PYG-4", "own practice"))
    expect(learnLabelLine(label("item:GT-14", "progit"))).toBe(line("GT-14", "via Pro Git"))
    expect(learnLabelLine(label("item:LA-1", "coursera/math-ml/c1"))).toBe(line("LA-1", "via Coursera Math, course 1"))
    expect(learnLabelLine(label("item:NP-3", "own", "review"))).toBe(line("Review of NP-3", "own practice"))
    expect(learnLabelLine(label("item:PY-13", "own", "redo"))).toBe(line("Redo of PY-13", "own practice"))
    expect(learnLabelLine(label("gate:PYG-4", null, "review"))).toBe("Review of Gate PYG-4")
    expect(learnLabelLine(label("gate:PYG-4", null, "redo"))).toBe("Redo of Gate PYG-4")
  })

  it("has no line for an empty label", () => {
    expect(learnLabelLine(label(null, null))).toBeNull()
  })

  it("never fails on a source or an item it does not know", () => {
    expect(learnLabelLine(label("item:PY-1", "zzz/unknown"))).toBe(line("PY-1", "via zzz/unknown"))
    expect(learnLabelLine(label("junk", null))).toBe("junk")
  })

  it("says only the item when there is no source yet", () => {
    expect(learnLabelLine(label("item:PY-2", null))).toBe("PY-2")
  })

  it("says own practice without the word via", () => {
    expect(learnSourceLine("own")).toBe("own practice")
    expect(learnSourceLine("other/video")).toBe("via a video")
  })
})
