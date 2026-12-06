// AB:LEARN.GATE-DATA:START
// The loader of the hard gates (Packet F1, DECISIONS_LEARN.md 19w, rules A and B of the handoff). A gate document is a JSON file (src/data/learn/gates/PYG-n.json). Vite turns each one into its OWN chunk, and this file only holds the list of the chunks:
// the text of a gate is fetched when its page is opened, and never before (nothing of it is in the main bundle or in the Learn chunk). A gate that has no file here keeps the page it has always had (the small region task).
// One load per tag: a second call gets the same promise, a finished load is kept, and a load that failed is NOT kept, so the next call tries again.
// prefetchGateDoc is the one early fetch: the card of the LAST item of a region calls it (that is where the arrow to the gate leads), and it does nothing when the connection says it wants to save data.
import type { GateDoc } from "@/data/learn/gates/gateDoc"

const FILES = import.meta.glob<GateDoc>("../data/learn/gates/PYG-*.json", { import: "default" })

function tagOf(path: string): string {
  return /(PYG-\d+)\.json$/.exec(path)?.[1] ?? path
}

const LOADERS = new Map<string, () => Promise<GateDoc>>(Object.entries(FILES).map(([path, load]) => [tagOf(path), load]))
const DONE = new Map<string, GateDoc>()
const PENDING = new Map<string, Promise<GateDoc>>()

// The tags that have a document, in the order of their numbers.
export const GATE_DOC_TAGS: readonly string[] = [...LOADERS.keys()].sort((a, b) => Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, "")))

export function hasGateDoc(tag: string): boolean {
  return LOADERS.has(tag)
}

// The document when it has been loaded already, else null (no fetch).
export function gateDocLoaded(tag: string): GateDoc | null {
  return DONE.get(tag) ?? null
}

export function loadGateDoc(tag: string): Promise<GateDoc> {
  const done = DONE.get(tag)
  if (done !== undefined) return Promise.resolve(done)
  const waiting = PENDING.get(tag)
  if (waiting !== undefined) return waiting
  const load = LOADERS.get(tag)
  if (load === undefined) return Promise.reject(new Error(`no document for the gate ${tag}`))
  const promise = load().then(
    (doc) => {
      DONE.set(tag, doc)
      PENDING.delete(tag)
      return doc
    },
    (error: unknown) => {
      PENDING.delete(tag)
      throw error
    },
  )
  PENDING.set(tag, promise)
  return promise
}

type SaveDataNavigator = { connection?: { saveData?: boolean } }

// True when the connection says the person wants to save data: nothing is fetched ahead then (the document here, the shared pieces of the gate page in LearnItemCard.tsx).
export function savingData(): boolean {
  return typeof navigator !== "undefined" && (navigator as SaveDataNavigator).connection?.saveData === true
}

// Fetch the document early, quietly. Not when the connection wants to save data, not when there is no document, and never an error on the screen.
export function prefetchGateDoc(tag: string | null): void {
  if (tag === null || !LOADERS.has(tag) || DONE.has(tag) || PENDING.has(tag) || savingData()) return
  loadGateDoc(tag).catch(() => undefined)
}

// For the tests only: forget what was loaded.
export function resetGateDocCache(): void {
  DONE.clear()
  PENDING.clear()
}
// AB:LEARN.GATE-DATA:END
