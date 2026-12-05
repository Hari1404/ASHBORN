// @vitest-environment jsdom
// The loader of the hard gates (src/lib/learnGateDoc.ts, Packet F1, DECISIONS_LEARN.md 19w): one load per tag, a finished load is kept, a failed one is not, and the early fetch (prefetchGateDoc) stays quiet on data-saver.
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { GATE_DOC_TAGS, gateDocLoaded, hasGateDoc, loadGateDoc, prefetchGateDoc, resetGateDocCache } from "./learnGateDoc"

function saveData(on: boolean | undefined): void {
  if (on === undefined) delete (navigator as unknown as { connection?: unknown }).connection
  else Object.defineProperty(navigator, "connection", { value: { saveData: on }, configurable: true })
}

beforeEach(() => resetGateDocCache())
afterEach(() => saveData(undefined))

describe("learnGateDoc: which gates have a document", () => {
  it("lists PYG-1 to PYG-11 in the order of their numbers (PYG-2 before PYG-10)", () => {
    expect(GATE_DOC_TAGS).toEqual(Array.from({ length: 11 }, (_, i) => `PYG-${i + 1}`))
  })

  it("says yes for a gate with a file and no for every other tag (the 25 gates not written, a made-up tag)", () => {
    expect(hasGateDoc("PYG-8")).toBe(true)
    expect(hasGateDoc("NPG-1")).toBe(false)
    expect(hasGateDoc("PBG-2")).toBe(false)
    expect(hasGateDoc("PYG-12")).toBe(false)
    expect(hasGateDoc("")).toBe(false)
  })
})

describe("learnGateDoc: loadGateDoc", () => {
  it("gives the document of the tag, and keeps it: the second ask is answered with the same object and no wait", async () => {
    expect(gateDocLoaded("PYG-1")).toBeNull()
    const doc = await loadGateDoc("PYG-1")
    expect(doc.tag).toBe("PYG-1")
    expect(doc.title).toBe("Temperature converter")
    expect(gateDocLoaded("PYG-1")).toBe(doc)
    expect(await loadGateDoc("PYG-1")).toBe(doc)
  })

  it("makes ONE load for two asks that come while it is on its way", async () => {
    const first = loadGateDoc("PYG-3")
    const second = loadGateDoc("PYG-3")
    expect(second).toBe(first)
    expect(await first).toBe(await second)
  })

  it("loads each gate by itself: asking for one gate does not load another", async () => {
    await loadGateDoc("PYG-2")
    expect(gateDocLoaded("PYG-2")).not.toBeNull()
    expect(gateDocLoaded("PYG-3")).toBeNull()
  })

  it("refuses a tag that has no document, and says which", async () => {
    await expect(loadGateDoc("NPG-1")).rejects.toThrow(/no document for the gate NPG-1/)
    expect(gateDocLoaded("NPG-1")).toBeNull()
  })
})

describe("learnGateDoc: prefetchGateDoc", () => {
  it("fetches the document early and quietly, so the gate opens with its text already there", async () => {
    prefetchGateDoc("PYG-4")
    await loadGateDoc("PYG-4") // the same promise: it waits for the prefetch
    expect(gateDocLoaded("PYG-4")?.tag).toBe("PYG-4")
  })

  it("does nothing on a connection that wants to save data (the page then loads the text when the gate is opened)", async () => {
    saveData(true)
    prefetchGateDoc("PYG-5")
    await new Promise((r) => setTimeout(r, 50))
    expect(gateDocLoaded("PYG-5")).toBeNull()
    saveData(false) // the control: the same call on a connection that does not say so does load it
    prefetchGateDoc("PYG-5")
    await loadGateDoc("PYG-5")
    expect(gateDocLoaded("PYG-5")).not.toBeNull()
  })

  it("does nothing for no gate, for a gate with no document and for a document that is already there, and never throws", async () => {
    expect(() => prefetchGateDoc(null)).not.toThrow()
    expect(() => prefetchGateDoc("NPG-1")).not.toThrow()
    await loadGateDoc("PYG-6")
    expect(() => prefetchGateDoc("PYG-6")).not.toThrow()
    expect(gateDocLoaded("NPG-1")).toBeNull()
  })
})
