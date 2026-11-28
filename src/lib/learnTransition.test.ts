import { describe, expect, it, vi } from "vitest"
import { LEARN_INDEX } from "./learnRules"
import { VT_NAME, canMove, cardMove, enterOf, nameForMove, playMove, unnameForMove, type CardMove } from "./learnTransition"
import { resolveGuideAddress, type ResolvedGuide } from "./learnView"

// The move between a subject and an item card (Packet 12B2). cardMove and enterOf are pure; playMove is given a fake document, so no browser is needed.
const at = (subject: string | null, item: string | null = null): ResolvedGuide => resolveGuideAddress({ subject, item }, LEARN_INDEX)
const HUB = at(null)

describe("cardMove: which change is a card move", () => {
  it("opens a card when the subject was shown and the address now names an item of it", () => {
    expect(cardMove(at("python"), at("python", "PY-14"))).toEqual({ kind: "open", subject: "python", item: "PY-14" })
  })

  it("closes a card when an item was shown and the address now names only the subject, remembering the item that was left", () => {
    expect(cardMove(at("python", "PY-14"), at("python"))).toEqual({ kind: "close", subject: "python", item: "PY-14" })
  })

  it("steps when one item of the subject gives way to another, remembering the one that was left", () => {
    expect(cardMove(at("python", "PY-14"), at("python", "PY-15"))).toEqual({ kind: "step", subject: "python", item: "PY-15", from: "PY-14" })
    expect(cardMove(at("python", "PY-15"), at("python", "PY-14"))).toEqual({ kind: "step", subject: "python", item: "PY-14", from: "PY-15" })
  })

  it("is no move when nothing changes", () => {
    expect(cardMove(at("python"), at("python"))).toBeNull()
    expect(cardMove(at("python", "PY-14"), at("python", "PY-14"))).toBeNull()
    expect(cardMove(HUB, HUB)).toBeNull()
  })

  it("is no move between the hub and a subject, in either direction", () => {
    expect(cardMove(HUB, at("python"))).toBeNull()
    expect(cardMove(at("python"), HUB)).toBeNull()
  })

  it("is no move between two subjects, nor from the hub straight to a card, nor from a card to the hub", () => {
    expect(cardMove(at("python"), at("numpy"))).toBeNull()
    expect(cardMove(at("python", "PY-14"), at("numpy", "NP-1"))).toBeNull()
    expect(cardMove(HUB, at("python", "PY-14"))).toBeNull()
    expect(cardMove(at("python", "PY-14"), HUB)).toBeNull()
  })

  it("reads an address that does not name an item as the subject: a wrong item is no card", () => {
    expect(cardMove(at("python"), at("python", "PY-999"))).toBeNull()
    expect(cardMove(at("python"), at("python", "NP-1"))).toBeNull()
  })

  it("is lenient with letters, as the address is: py-14 is PY-14", () => {
    expect(cardMove(at("Python"), at("python", "py-14"))).toEqual({ kind: "open", subject: "python", item: "PY-14" })
  })
})

describe("enterOf: how the card arrives", () => {
  it("is step only for a step", () => {
    const step: CardMove = { kind: "step", subject: "python", item: "PY-15", from: "PY-14" }
    expect(enterOf(step)).toBe("step")
  })

  it("is open for an open, a close, and for every change that is not a card move (an address typed in)", () => {
    expect(enterOf({ kind: "open", subject: "python", item: "PY-14" })).toBe("open")
    expect(enterOf({ kind: "close", subject: "python", item: "PY-14" })).toBe("open")
    expect(enterOf(null)).toBe("open")
  })
})

describe("canMove: whether a move can be played here", () => {
  const withApi = { startViewTransition: () => ({}) } as unknown as Pick<Document, "startViewTransition">
  it("can with the browser api and no wish for less motion", () => {
    expect(canMove(withApi, false)).toBe(true)
  })
  it("cannot with less motion", () => {
    expect(canMove(withApi, true)).toBe(false)
  })
  it("cannot without a document or without the api", () => {
    expect(canMove(null, false)).toBe(false)
    expect(canMove({} as Pick<Document, "startViewTransition">, false)).toBe(false)
  })
})

describe("the shared name", () => {
  it("is put on an element and taken off again, and a missing element is left alone", () => {
    const el = { style: { viewTransitionName: "" } } as unknown as HTMLElement
    nameForMove(el)
    expect(el.style.viewTransitionName).toBe(VT_NAME)
    unnameForMove(el)
    expect(el.style.viewTransitionName).toBe("")
    expect(() => nameForMove(null)).not.toThrow()
    expect(() => unnameForMove(null)).not.toThrow()
  })

  it("is the name that the css gives its animation to", () => {
    expect(VT_NAME).toBe("itm")
  })
})

type Fake = { doc: Document; updates: (() => void)[]; settle: (how: "ok" | "fail") => void }
function fakeDocument(): Fake {
  const updates: (() => void)[] = []
  let ok: () => void = () => undefined
  let fail: (e: unknown) => void = () => undefined
  const finished = new Promise<void>((resolve, reject) => {
    ok = resolve
    fail = reject
  })
  const doc = {
    startViewTransition: (update: () => void) => {
      updates.push(update)
      return { finished }
    },
  } as unknown as Document
  return { doc, updates, settle: (how) => (how === "ok" ? ok() : fail(new Error("skipped"))) }
}

describe("playMove", () => {
  it("does the update and then `after` at once, and returns null, when it cannot play (no document, no api, less motion)", () => {
    const calls: string[] = []
    const update = (): void => void calls.push("update")
    const after = (): void => void calls.push("after")
    expect(playMove(null, false, update, after)).toBeNull()
    expect(playMove({} as Document, false, update, after)).toBeNull()
    const fake = fakeDocument()
    expect(playMove(fake.doc, true, update, after)).toBeNull()
    expect(fake.updates).toHaveLength(0)
    expect(calls).toEqual(["update", "after", "update", "after", "update", "after"])
  })

  it("hands the update to the browser and waits: `after` runs only when the move is over", async () => {
    const fake = fakeDocument()
    const update = vi.fn()
    const after = vi.fn()
    const transition = playMove(fake.doc, false, update, after)
    expect(transition).not.toBeNull()
    expect(fake.updates).toEqual([update])
    expect(update).not.toHaveBeenCalled()
    await Promise.resolve()
    expect(after).not.toHaveBeenCalled()
    fake.settle("ok")
    await transition?.finished
    await Promise.resolve()
    expect(after).toHaveBeenCalledTimes(1)
  })

  it("runs `after` also when the move was skipped or broke", async () => {
    const fake = fakeDocument()
    const after = vi.fn()
    const transition = playMove(fake.doc, false, vi.fn(), after)
    fake.settle("fail")
    await transition?.finished.catch(() => undefined)
    await Promise.resolve()
    expect(after).toHaveBeenCalledTimes(1)
  })
})
