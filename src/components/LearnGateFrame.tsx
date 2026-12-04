import { useEffect, useRef, useState, type RefObject } from "react"
import { currentEntry, pinnedEntry, settlePin, type Pin } from "@/lib/gateRail"
import { prefersReducedMotion } from "@/lib/learnMotion"
import "@/learnGateFrame.css"

// AB:LEARN.GATE-FRAME:START
// What a gate with the paper look has around its words (Packet F2, DECISIONS_LEARN.md 19y), taken from the target file: the progress line with its marker at the top of the window, the contents list at the left of the column, and the stamp that is hit on the page when the gate is passed.
// It is loaded with React.lazy only for a gate that has an entry in GATE_LOOKS (LearnItemCard.tsx); its css (src/learnGateFrame.css) comes with it, and the colours and the marker of each gate come from that gate's own theme file (src/gateTheme10.css).
// ONE passive scroll listener serves the progress line and the contents list (rule G of the handoff): it is throttled with requestAnimationFrame, writes ONE custom property, --ab-gp-p (0 to 1), on the page of the gate (not on the root of the document), moves the list's current entry only when it changes, and is removed when the page goes. There is no observer here: the places of the four entries are read from the page on each frame of a scroll (four reads), so a column that arrives late (it is a lazy chunk) needs no extra watching.
// A click on an entry is remembered (a pin) until the page has arrived at it (at that place, or at its end), and for as long as the page then stays where it arrived: the shut answer is a short section in the last 280 px, so a click on it can only end with the page at its end, and the rule "at the end, the last entry is current" would light Pass instead of the entry that was clicked. The page is not asked where a click will end (content-visibility makes the height of the page change while it scrolls); it is watched. The pin ends as soon as the page moves away from where it arrived.
// The list is for a laptop (900 px and wider); the progress line is on every size. The four entries are the sections the reading column marks with data-rail (LearnGateReading.tsx: step1, step2, answer) and the foot of the page (LearnItemCard.tsx: pass).

type RailEntry = { key: string; label: string }

// The words of the first step are those of its heading in LearnGateReading.tsx; the second step takes the title of the gate's own text.
function entriesOf(step2Title: string): RailEntry[] {
  return [
    { key: "step1", label: "Step 1: The small task" },
    { key: "step2", label: `Step 2: ${step2Title}` },
    { key: "answer", label: "The answer" },
    { key: "pass", label: "Pass" },
  ]
}

export function GateRail({ page, step2Title }: { page: RefObject<HTMLElement | null>; step2Title: string }) {
  const [on, setOn] = useState(-1)
  const pin = useRef<Pin | null>(null)
  const entries = entriesOf(step2Title)
  useEffect(() => {
    const el = page.current
    const scroller = el === null ? null : el.closest<HTMLElement>(".ab-learn")
    if (el === null || scroller === null) return undefined
    let frame = 0
    const read = (): void => {
      frame = 0
      const room = scroller.scrollHeight - scroller.clientHeight
      const top = scroller.scrollTop
      el.style.setProperty("--ab-gp-p", (room > 0 ? Math.min(1, Math.max(0, top / room)) : 0).toFixed(4))
      const box = scroller.getBoundingClientRect()
      const tops = ["step1", "step2", "answer", "pass"].map((key) => {
        const target = el.querySelector(`[data-rail="${key}"]`)
        return target === null ? null : target.getBoundingClientRect().top
      })
      const atEnd = room > 0 && room - top < 4
      const held = pin.current
      if (held !== null) {
        const place = tops[held.index] ?? null
        pin.current = settlePin(held, place === null ? null : place - box.top, atEnd)
      }
      setOn(pinnedEntry(pin.current) ?? currentEntry(tops, box.top + scroller.clientHeight * 0.3, atEnd))
    }
    const onScroll = (): void => {
      if (frame === 0) frame = requestAnimationFrame(read)
    }
    scroller.addEventListener("scroll", onScroll, { passive: true })
    read()
    return () => {
      scroller.removeEventListener("scroll", onScroll)
      if (frame !== 0) cancelAnimationFrame(frame)
    }
  }, [page])
  const go = (key: string): void => {
    const target = page.current?.querySelector(`[data-rail="${key}"]`) ?? null
    if (target === null) return
    const scroller = page.current?.closest<HTMLElement>(".ab-learn") ?? null
    pin.current = null
    if (scroller !== null) {
      const room = scroller.scrollHeight - scroller.clientHeight
      const stop = parseFloat(getComputedStyle(target).scrollMarginTop) || 0 // where the page puts the place under the top of the scroller (scroll-margin-top, css)
      const index = entries.findIndex((entry) => entry.key === key)
      pin.current = settlePin({ index, stop, at: null }, target.getBoundingClientRect().top - scroller.getBoundingClientRect().top, room > 0 && room - scroller.scrollTop < 4)
      const now = pinnedEntry(pin.current)
      if (now !== null) setOn(now) // the page is already there: no scroll event will come to say so
    }
    target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" })
  }
  return (
    <>
      <div className="ab-gf-prog" aria-hidden="true">
        <span className="ab-gf-line" />
        <span className="ab-gf-mark" />
      </div>
      <nav className="ab-gf-rail" aria-label="On this page">
        {entries.map((entry, i) => (
          <button key={entry.key} type="button" className="ab-gf-ent" data-on={i === on ? "true" : undefined} aria-current={i === on ? "location" : undefined} onClick={() => go(entry.key)}>
            {entry.label}
          </button>
        ))}
      </nav>
    </>
  )
}

// The stamp of a passed gate: two rings, the tag, a word of the gate's own, the day. It is decoration (the same facts are in the hint under the Pass button), so it is hidden from a screen reader. A gate that is passed in this view gets it hit on the page (data-fresh: the css plays the thump once); a gate that was already passed when the page opened has it at rest.
export function GateStamp({ tag, word, day, fresh }: { tag: string; word: string; day: string; fresh: boolean }) {
  return (
    <svg className="ab-gf-stamp" viewBox="0 0 140 140" aria-hidden="true" data-fresh={fresh ? "true" : undefined}>
      <defs>
        <filter id="ab-gf-rough">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3" />
        </filter>
      </defs>
      <g filter="url(#ab-gf-rough)" fill="none" stroke="currentColor" strokeWidth="5">
        <circle cx="70" cy="70" r="62" />
        <circle cx="70" cy="70" r="50" strokeWidth="2" />
      </g>
      <g filter="url(#ab-gf-rough)" fill="currentColor" textAnchor="middle">
        <text className="ab-gf-s1" x="70" y="50">
          {tag}
        </text>
        <text className="ab-gf-s2" x="70" y="82">
          {word}
        </text>
        <text className="ab-gf-s3" x="70" y="104">
          {day}
        </text>
      </g>
    </svg>
  )
}
// AB:LEARN.GATE-FRAME:END
