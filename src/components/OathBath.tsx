import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { bathHint, bathLine, bathSaid } from "@/lib/oathView"

// AB:OATH.BATH:START
// The label of the Face washes row of the Oath panel (the F badge and the words), held to mark the day as BATHED (DECISIONS_OATH_HABITS.md section 4, CONNECTIONS.md C116). Two layers:
// the plain label (light on dark) and, on top of it, an ember layer that holds the same words in dark ink and is clipped by the fill. So the words turn dark exactly where the fill has passed, and nothing else is needed to colour them.
// The fill needs no timer of its own: data-full says where it is going (full when bathed XOR held), and the css moves it there in the hold time (held) or in a moment (let go). The same attribute makes a second hold an undo: held on a bathed row the fill drains.
// The hold time (holdMs) is a setting (oathMaths.ts, bathHoldMs). A press shorter than that does nothing. Let go, leave the label, a cancelled touch, losing the focus, the panel shutting (no reading, no connection) or the bath changing from elsewhere ends the hold and nothing is sent.
// A key (Space or Enter) holds as a finger does. A click with no pointer and no key is a screen reader's press and counts as a whole hold (the same as HOLD TO MOVE UP of the Floors). Where the phone allows it a completed hold vibrates for a moment.
// The label never changes the face count: it only says bathed or not (onChange). Writing it is the business of useOath (setBathed).

export const BATH_VIBRATE_MS = 40

type OathBathProps = {
  bathed: boolean
  holdMs: number
  // the panel is shut: no reading yet or no connection
  shut: boolean
  onChange: (bathed: boolean) => void
}

type HeldBy = "pointer" | "key" | null

export default function OathBath({ bathed, holdMs, shut, onChange }: OathBathProps) {
  const [holding, setHolding] = useState(false)
  const [said, setSaid] = useState("")
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const heldBy = useRef<HeldBy>(null)
  // what the bath was when this hold began: a hold ends in the opposite of it
  const startedAs = useRef(bathed)
  const changeRef = useRef(onChange)
  const hintId = useId()

  useLayoutEffect(() => {
    changeRef.current = onChange
  })

  const stop = useCallback(() => {
    clearTimeout(timer.current)
    heldBy.current = null
    setHolding(false)
  }, [])

  const commit = useCallback(
    (next: boolean) => {
      stop()
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(BATH_VIBRATE_MS)
      setSaid(bathSaid(next))
      changeRef.current(next)
    },
    [stop],
  )

  const begin = (by: "pointer" | "key") => {
    if (shut || heldBy.current !== null) return
    startedAs.current = bathed
    heldBy.current = by
    setHolding(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => commit(!startedAs.current), holdMs)
  }

  // The panel was shut while a hold was on its way: that hold is over. The state is settled while drawing (React's way to follow a prop), the timer and the owner of the hold in the effect.
  const [seenShut, setSeenShut] = useState(shut)
  if (seenShut !== shut) {
    setSeenShut(shut)
    if (shut) setHolding(false)
  }
  useEffect(() => {
    if (!shut) return
    clearTimeout(timer.current)
    heldBy.current = null
  }, [shut])

  // the bath changed from elsewhere (another device, a reading) while it was held: that hold is over
  useEffect(() => {
    if (holding && bathed !== startedAs.current) stop()
  }, [bathed, holding, stop])

  useEffect(() => () => clearTimeout(timer.current), [])

  const letGo = (by: "pointer" | "key") => {
    if (heldBy.current === by) stop()
  }

  return (
    <div className="ab-oath-bath" data-holding={holding ? "on" : undefined} data-full={bathed !== holding ? "on" : undefined} data-bathed={bathed ? "on" : undefined} data-shut={shut ? "on" : undefined} style={{ "--ab-oath-hold": String(holdMs) + "ms" } as React.CSSProperties}>
      <button
        type="button"
        className="ab-oath-bhold"
        disabled={shut}
        aria-pressed={bathed}
        aria-describedby={hintId}
        onPointerDown={(e) => {
          if (e.button === 0) begin("pointer")
        }}
        onPointerUp={() => letGo("pointer")}
        onPointerLeave={() => letGo("pointer")}
        onPointerCancel={() => letGo("pointer")}
        onBlur={stop}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return
          e.preventDefault()
          if (!e.repeat) begin("key")
        }}
        onKeyUp={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return
          e.preventDefault()
          letGo("key")
        }}
        // a click with no pointer and no key is a screen reader's press
        onClick={(e) => {
          if (e.detail === 0 && heldBy.current === null && !shut) commit(!bathed)
        }}
      >
        <span className="ab-oath-letter" aria-hidden="true">
          F
        </span>
        <span className="ab-oath-btxt">
          <span className="ab-oath-rn">Face washes</span>
          <span className="ab-oath-rs">{bathLine(bathed)}</span>
        </span>
      </button>
      <span className="ab-oath-bfill" aria-hidden="true">
        <span className="ab-oath-iletter">F</span>
        <span className="ab-oath-btxt">
          <span className="ab-oath-irn">Face washes</span>
          <span className="ab-oath-irs">{bathLine(bathed)}</span>
        </span>
      </span>
      <span id={hintId} className="ab-oath-sr">
        {bathHint(holdMs, bathed)}
      </span>
      <span className="ab-oath-sr" role="status">
        {said}
      </span>
    </div>
  )
}
// AB:OATH.BATH:END
