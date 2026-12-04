// @vitest-environment jsdom
// The hook of the gate page (src/lib/useGateDoc.ts, Packet F1): none / loading / ready / error with a way to try again. The loader is replaced by one the test can hold back and make fail.
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { GateDoc } from "@/data/learn/gates/gateDoc"

const loader = vi.hoisted(() => ({ has: true, loaded: null as unknown, load: undefined as unknown as (tag: string) => Promise<unknown> }))
vi.mock("@/lib/learnGateDoc", () => ({ hasGateDoc: () => loader.has, gateDocLoaded: () => loader.loaded, loadGateDoc: (tag: string) => loader.load(tag) }))

import { useGateDoc } from "./useGateDoc"

const doc = (tag: string, title: string): GateDoc => ({ tag, region: "python/A", title, seedMinutes: 60, uses: [], pulls: [], step1: [], step2: { title: "", blocks: [] }, answer: [] })

let root: Root | null = null
let container: HTMLElement | null = null

function Probe({ tag }: { tag: string }) {
  const s = useGateDoc(tag)
  return createElement(
    "div",
    { id: "s", "data-status": s.status, "data-title": s.status === "ready" ? s.doc.title : "" },
    s.status === "error" ? createElement("button", { id: "retry", onClick: s.retry }, "retry") : null,
  )
}
function show(tag: string): void {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(createElement(Probe, { tag })))
}
const status = (): string | undefined => container?.querySelector<HTMLElement>("#s")?.dataset.status
const title = (): string | undefined => container?.querySelector<HTMLElement>("#s")?.dataset.title
function deferred<T>(): { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void } {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((a, b) => {
    resolve = a
    reject = b
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  loader.has = true
  loader.loaded = null
  loader.load = () => Promise.reject(new Error("no load set"))
})
afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
})

describe("useGateDoc", () => {
  it("says none for a gate that has no document, and asks for nothing", () => {
    loader.has = false
    const load = vi.fn()
    loader.load = load
    show("NPG-1")
    expect(status()).toBe("none")
    expect(load).not.toHaveBeenCalled()
  })

  it("says loading, then ready with the document when the load is done", async () => {
    const d = deferred<GateDoc>()
    loader.load = () => d.promise
    show("PYG-1")
    expect(status()).toBe("loading")
    await act(async () => d.resolve(doc("PYG-1", "Parking meter")))
    expect(status()).toBe("ready")
    expect(title()).toBe("Parking meter")
  })

  it("says ready at the first picture, with no flash of loading, when the document was loaded before", () => {
    loader.loaded = doc("PYG-2", "Registration desk")
    const load = vi.fn()
    loader.load = load
    show("PYG-2")
    expect(status()).toBe("ready")
    expect(title()).toBe("Registration desk")
    expect(load).not.toHaveBeenCalled()
  })

  it("says error when the load fails, and Try again asks once more and ends ready", async () => {
    const calls: string[] = []
    let n = 0
    loader.load = (tag) => {
      calls.push(tag)
      n += 1
      return n === 1 ? Promise.reject(new Error("offline")) : Promise.resolve(doc(tag, "Parking meter"))
    }
    show("PYG-1")
    await act(async () => {})
    expect(status()).toBe("error")
    await act(async () => container?.querySelector<HTMLElement>("#retry")?.click())
    expect(calls).toEqual(["PYG-1", "PYG-1"])
    expect(status()).toBe("ready")
  })

  it("never shows the document of the gate before for the gate after: a new tag is loading until its own text is here", async () => {
    const first = deferred<GateDoc>()
    const second = deferred<GateDoc>()
    loader.load = (tag) => (tag === "PYG-1" ? first.promise : second.promise)
    show("PYG-1")
    await act(async () => first.resolve(doc("PYG-1", "Parking meter")))
    expect(title()).toBe("Parking meter")
    act(() => root?.render(createElement(Probe, { tag: "PYG-2" })))
    expect(status()).toBe("loading")
    expect(title()).toBe("")
    await act(async () => second.resolve(doc("PYG-2", "Registration desk")))
    expect(title()).toBe("Registration desk")
  })

  it("drops a load that ends after the page is gone (no update of a page that is not there)", async () => {
    const d = deferred<GateDoc>()
    loader.load = () => d.promise
    show("PYG-1")
    act(() => root?.unmount())
    root = null
    await expect(act(async () => d.resolve(doc("PYG-1", "x")))).resolves.not.toThrow()
  })
})
