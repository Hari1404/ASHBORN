// The pin of the contents list of a paper gate (Packet F2, DECISIONS_LEARN.md 19y): a click on an entry is remembered so that the list can say the entry that was clicked, even where the page can only go to its end. The functions are pure (src/lib/gateRail.ts); the page that uses them is src/components/LearnGateFrame.tsx (its own test is LearnGateFrame.test.tsx). gateRail.test.ts is the test of currentEntry and is left as it was uploaded.
import { describe, expect, it } from "vitest"
import { pinnedEntry, settlePin, type Pin } from "./gateRail"

const fresh = (index: number, stop = 44): Pin => ({ index, stop, at: null })

describe("settlePin: a pin that has not arrived yet", () => {
  it("stays as it is, not arrived, while the place is still on its way (a smooth scroll is going)", () => {
    expect(settlePin(fresh(2), 900, false)).toEqual({ index: 2, stop: 44, at: null })
    expect(settlePin(fresh(2), -900, false)).toEqual({ index: 2, stop: 44, at: null })
  })

  it("has arrived at the place when the place is at its stop, to within 2 px", () => {
    expect(settlePin(fresh(1), 44, false)?.at).toBe("place")
    expect(settlePin(fresh(1), 46, false)?.at).toBe("place")
    expect(settlePin(fresh(1), 42, false)?.at).toBe("place")
    expect(settlePin(fresh(1), 47, false)?.at).toBeNull()
    expect(settlePin(fresh(1), 41, false)?.at).toBeNull()
  })

  it("has arrived at the END when the page is at its end and the place is further down than the page can go", () => {
    expect(settlePin(fresh(2), 330, true)?.at).toBe("end")
    expect(settlePin(fresh(3), 90, true)?.at).toBe("end")
  })

  it("has NOT arrived at the end for a place that is above its stop: a pin left behind cannot light an entry that is out of sight", () => {
    expect(settlePin(fresh(1), -1500, true)?.at).toBeNull()
    expect(settlePin(fresh(1), 20, true)?.at).toBeNull()
  })

  it("has not arrived at the end when the page is not at its end, however far down the place is", () => {
    expect(settlePin(fresh(2), 330, false)?.at).toBeNull()
  })

  it("has not arrived when the place is not on the page, and does not fail", () => {
    expect(settlePin(fresh(2), null, true)).toEqual({ index: 2, stop: 44, at: null })
    expect(settlePin(fresh(2), null, false)).toEqual({ index: 2, stop: 44, at: null })
  })

  it("takes the stop of the pin into account (the scroll-margin-top of the place)", () => {
    expect(settlePin(fresh(1, 0), 44, false)?.at).toBeNull()
    expect(settlePin(fresh(1, 0), 1, false)?.at).toBe("place")
  })

  it("does not change the pin it is given", () => {
    const pin = fresh(1)
    settlePin(pin, 44, false)
    expect(pin.at).toBeNull()
  })
})

describe("settlePin: a pin that has arrived at its place", () => {
  const there: Pin = { index: 1, stop: 44, at: "place" }

  it("holds while the place stays at its stop", () => {
    expect(settlePin(there, 44, false)).toBe(there)
    expect(settlePin(there, 45, false)).toBe(there)
  })

  it("ends the moment the place has moved away, in either direction", () => {
    expect(settlePin(there, 80, false)).toBeNull()
    expect(settlePin(there, 10, false)).toBeNull()
  })

  it("ends when the page jumps to its end, so Pass is not hidden by an entry that was clicked earlier", () => {
    expect(settlePin(there, -2100, true)).toBeNull()
  })

  it("ends when the place is not on the page any more", () => {
    expect(settlePin(there, null, false)).toBeNull()
  })
})

describe("settlePin: a pin that has arrived at the end of the page", () => {
  const there: Pin = { index: 2, stop: 44, at: "end" }

  it("holds while the page stays at its end", () => {
    expect(settlePin(there, 330, true)).toBe(there)
    expect(settlePin(there, 360, true)).toBe(there)
  })

  it("ends the moment the page is scrolled up from its end", () => {
    expect(settlePin(there, 930, false)).toBeNull()
  })
})

describe("pinnedEntry: the entry that a pin says is current", () => {
  it("is none without a pin, and none for a pin that has not arrived (the page rule decides then)", () => {
    expect(pinnedEntry(null)).toBeNull()
    expect(pinnedEntry(fresh(2))).toBeNull()
  })

  it("is the clicked entry for a pin that has arrived, at its place or at the end", () => {
    expect(pinnedEntry({ index: 0, stop: 44, at: "place" })).toBe(0)
    expect(pinnedEntry({ index: 2, stop: 44, at: "end" })).toBe(2)
  })
})
