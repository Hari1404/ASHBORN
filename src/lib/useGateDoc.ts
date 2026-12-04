// AB:LEARN.GATE-DATA:START
// The hook of the gate page: "none" (this gate has no document: the old page), "loading", "ready" (with the document) or "error" (with a way to try again).
// A document that was loaded before comes back at once, with no flash of "loading".
import { useCallback, useEffect, useState } from "react"
import type { GateDoc } from "@/data/learn/gates/gateDoc"
import { gateDocLoaded, hasGateDoc, loadGateDoc } from "@/lib/learnGateDoc"

export type GateDocState = { status: "none" } | { status: "loading" } | { status: "ready"; doc: GateDoc } | { status: "error"; retry: () => void }

type Fetched = { tag: string; doc: GateDoc } | { tag: string; failed: true }

export function useGateDoc(tag: string): GateDocState {
  const [got, setGot] = useState<Fetched | null>(null)
  const [round, setRound] = useState(0)
  const known = gateDocLoaded(tag)
  const wanted = hasGateDoc(tag)
  useEffect(() => {
    if (!wanted || gateDocLoaded(tag) !== null) return
    let live = true
    loadGateDoc(tag).then(
      (doc) => {
        if (live) setGot({ tag, doc })
      },
      () => {
        if (live) setGot({ tag, failed: true })
      },
    )
    return () => {
      live = false
    }
  }, [tag, wanted, round])
  const retry = useCallback(() => {
    setGot(null)
    setRound((n) => n + 1)
  }, [])
  if (!wanted) return { status: "none" }
  if (known !== null) return { status: "ready", doc: known }
  if (got !== null && got.tag === tag) return "doc" in got ? { status: "ready", doc: got.doc } : { status: "error", retry }
  return { status: "loading" }
}
// AB:LEARN.GATE-DATA:END
