import { Fragment, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { Lock, LockOpen, Plus } from "lucide-react"
import type { Block, GateDoc, Inline, ListItem } from "@/data/learn/gates/gateDoc"
import { GATE_NOTES, STEP_ANIMATION_GATES, noteFor, type GateNoteSet } from "@/data/learn/gates/gateNotes"
import "@/learnGate.css"

// AB:LEARN.GATE-VIEW:START
// The reading column of a hard gate (Packet F1, DECISIONS_LEARN.md 19w). A hard gate is 11 to 34 thousand characters, so it is read down a page, not set in tiles: what the gate pulls in, Step 1 (today's small task, word for word), Step 2 (the gate itself) and, last, the answer behind a button.
// This file is loaded only when a gate that has a document is opened (React.lazy in LearnItemCard.tsx), and its css (src/learnGate.css) comes with it, so nothing of it is in the main bundle or in the first Learn chunk.
// Everything is drawn from the GateDoc as React text: no HTML string, no markdown at run time, no highlighter (a code block is ONE text node inside a pre). The words of a heading, a list item and a table cell are lists of pieces (Inline).
// THE ANSWER (rule C of the handoff): about half of a gate's words are its answer, so they are not mounted until the answer has been opened once. After that they stay mounted and the button hides and shows them. Opening it is also what the Pass button waits for (LearnItemCard.tsx keeps that switch).
// Sections below the first screen carry content-visibility: auto (learnGate.css): a browser that supports it skips the layout of what is not on the screen. No scroll listener and no timer lives here. ONE kind of observer does, in ONE place, as a narrow exception to rule D that the owner has still to confirm (GateOl, Packet F3e, DECISIONS_LEARN.md 19z): the numbered lists of STEP 2 of gates 2 to 8 (STEP_ANIMATION_GATES in gateNotes.ts) watch their own steps, a few dozen elements in all, and give a step the class in the first time it is on the screen, which starts the number, the line to the next number and the margin note of that step (the sheets of the gates, gatePaper.css and gateThemeN.css). No other list is watched: not Step 1, not the answer, not a nested list, not a gate with no such sheet. A list is armed only when the browser has IntersectionObserver and the person has not asked for less motion; otherwise, and when the exception is taken out, every step is drawn as it ends.
// The margin notes (src/data/learn/gates/gateNotes.ts) belong to the numbered lists of Step 2 only.
type ReadingProps = {
  doc: GateDoc
  revealed: boolean // the answer is open
  onToggle: () => void // open or close the answer
  step1Answer: ReactNode // the short answer of today's task, drawn by the page (it comes from tier1.ts, not from the document)
}

function Inl({ x }: { x: readonly Inline[] }) {
  return (
    <>
      {x.map((part, i) => {
        if (typeof part === "string") return <Fragment key={i}>{part}</Fragment>
        if ("c" in part) {
          return (
            <code key={i} className="ab-learn-code">
              {part.c}
            </code>
          )
        }
        if ("b" in part) {
          return (
            <strong key={i} className="ab-gate-b">
              <Inl x={part.b} />
            </strong>
          )
        }
        return (
          <em key={i}>
            <Inl x={part.i} />
          </em>
        )
      })}
    </>
  )
}

// The lines of a block of code, for its caption: a closing newline does not make one more.
function countLines(text: string): number {
  const trimmed = text.endsWith("\n") ? text.slice(0, -1) : text
  return trimmed === "" ? 0 : trimmed.split("\n").length
}

function Items({ items, notes }: { items: readonly ListItem[]; notes?: GateNoteSet }) {
  return (
    <>
      {items.map((item, i) => {
        const note = noteFor(notes, item.x)
        return (
          <li key={i}>
            <Inl x={item.x} />
            {item.more === undefined ? null : <Blocks blocks={item.more} />}
            {note === undefined ? null : (
              <span className="ab-gate-note" data-note={notes?.look} style={note.tilt === undefined ? undefined : ({ "--ab-gp-r": `${note.tilt}deg` } as CSSProperties)}>
                {note.text}
              </span>
            )}
          </li>
        )
      })}
    </>
  )
}

// A numbered list. Each step gets the class "in" the first time it is on the screen (the number, the line to the next number and the margin note start then). The list says that it is waiting with data-armed (set before the first paint); without an observer, or when the person wants less motion, it never does, and every step stands drawn as it ends.
function GateOl({ items, start, notes, animate }: { items: readonly ListItem[]; start?: number; notes?: GateNoteSet; animate: boolean }) {
  const ref = useRef<HTMLOListElement>(null)
  useLayoutEffect(() => {
    const ol = ref.current
    if (!animate || ol === null || typeof IntersectionObserver === "undefined") return
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.classList.add("in")
          io.unobserve(entry.target)
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    )
    ol.dataset.armed = "true"
    for (const li of Array.from(ol.children)) io.observe(li)
    return () => {
      io.disconnect()
      delete ol.dataset.armed
    }
  }, [items, animate])
  return (
    <ol ref={ref} className="ab-gate-ol" start={start}>
      <Items items={items} notes={notes} />
    </ol>
  )
}

// The one small filter that the stamps of gate 4 are drawn through (they get a rough edge, as in the owner's file). It is in the page only when a stamp is.
function GateRough() {
  return (
    <svg className="ab-gate-rough" width="0" height="0" aria-hidden="true" focusable="false">
      <filter id="ab-gate-rough">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="3" />
      </filter>
    </svg>
  )
}

function Blocks({ blocks, notes, wake }: { blocks: readonly Block[]; notes?: GateNoteSet; wake?: boolean }) {
  return (
    <>
      {blocks.map((block, i) => {
        switch (block.t) {
          case "p":
            return (
              <p key={i} className="ab-gate-p">
                <Inl x={block.x} />
              </p>
            )
          case "lead":
            return (
              <p key={i} className="ab-gate-p ab-gate-lead">
                <Inl x={block.x} />
              </p>
            )
          case "h":
            return block.lvl === 4 ? (
              <h3 key={i} className="ab-gate-label">
                <Inl x={block.x} />
              </h3>
            ) : (
              <h3 key={i} className="ab-gate-h3">
                <Inl x={block.x} />
              </h3>
            )
          case "ul":
            return (
              <ul key={i} className="ab-gate-ul">
                <Items items={block.li} />
              </ul>
            )
          case "ol":
            return <GateOl key={i} items={block.li} start={block.start} notes={notes} animate={wake === true} />
          case "table":
            return (
              <div key={i} className="ab-gate-tw" tabIndex={0} role="region" aria-label="Table, scrolls sideways">
                <table className="ab-gate-table">
                  <thead>
                    <tr>
                      {block.head.map((cell, c) => (
                        <th key={c} scope="col">
                          <Inl x={cell} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          <td key={c}>
                            <Inl x={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          default: {
            const lines = countLines(block.x)
            return (
              <figure key={i} className="ab-gate-code">
                <figcaption className="ab-gate-cap">{`${block.lang} \u00b7 ${lines} ${lines === 1 ? "line" : "lines"}`}</figcaption>
                <pre className="ab-gate-pre" data-lang={block.lang} tabIndex={0}>
                  <code>{block.x}</code>
                </pre>
              </figure>
            )
          }
        }
      })}
    </>
  )
}

export default function LearnGateReading({ doc, revealed, onToggle, step1Answer }: ReadingProps) {
  const base = useId()
  const [everOpened, setEverOpened] = useState(revealed)
  if (revealed && !everOpened) setEverOpened(true) // the answer is mounted from the first time it is opened, and kept
  const id = (name: string): string => `${base}-${name}`
  const notes = GATE_NOTES[doc.tag] // the margin notes of this gate, or none
  return (
    <article className="ab-gate" data-gate={doc.tag} aria-label={`The gate ${doc.title}`}>
      {doc.pulls.length === 0 ? null : (
        <section className="ab-gate-sec" data-sec="pulls" aria-labelledby={id("pulls")}>
          <h2 className="ab-gate-h2" id={id("pulls")}>
            Pulls in
          </h2>
          <p className="ab-gate-p">The gate opens only after the regions of these items are passed.</p>
          <div className="ab-gate-tw" tabIndex={0} role="region" aria-label="What the gate pulls in, scrolls sideways">
            <table className="ab-gate-table">
              <thead>
                <tr>
                  <th scope="col">From</th>
                  <th scope="col">Items</th>
                  <th scope="col">Used for</th>
                </tr>
              </thead>
              <tbody>
                {doc.pulls.map((pull, i) => (
                  <tr key={i}>
                    <td>{pull.from}</td>
                    <td>{pull.items.join(", ")}</td>
                    <td>
                      <Inl x={pull.usedFor} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <section className="ab-gate-sec" aria-labelledby={id("s1")}>
        <h2 className="ab-gate-h2" id={id("s1")} data-rail="step1">
          <span className="ab-gate-step">Step 1</span>
          The small task
        </h2>
        <Blocks blocks={doc.step1} />
      </section>
      <section className="ab-gate-sec" aria-labelledby={id("s2")}>
        <h2 className="ab-gate-h2" id={id("s2")} data-rail="step2">
          <span className="ab-gate-step">Step 2</span>
          {doc.step2.title}
        </h2>
        {notes?.look === "stamp" ? <GateRough /> : null}
        <Blocks blocks={doc.step2.blocks} notes={notes} wake={STEP_ANIMATION_GATES.has(doc.tag)} />
      </section>
      <section className="ab-gate-sec ab-gate-ans" data-rail="answer" data-open={revealed ? "true" : "false"} aria-labelledby={id("ans")}>
        <h2 className="ab-gate-ahead">
          <button type="button" className="ab-gate-abtn" aria-expanded={revealed} aria-controls={everOpened ? id("answer") : undefined} onClick={onToggle}>
            {revealed ? <LockOpen className="ab-gate-alock" aria-hidden="true" /> : <Lock className="ab-gate-alock" aria-hidden="true" />}
            <span className="ab-gate-at" id={id("ans")}>
              The answer
            </span>
            <em className="ab-gate-ah">{revealed ? "Hide the answer" : "Reveal the answer"}</em>
            <Plus className="ab-gate-aplus" aria-hidden="true" />
          </button>
        </h2>
        {everOpened ? (
          <div className="ab-gate-answer" id={id("answer")} hidden={!revealed}>
            <h3 className="ab-gate-label">Step 1: the short answer</h3>
            {step1Answer}
            <h3 className="ab-gate-label">Step 2: the gate</h3>
            <Blocks blocks={doc.answer} />
          </div>
        ) : null}
      </section>
    </article>
  )
}
// AB:LEARN.GATE-VIEW:END
