import { Fragment, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react"
import { Bug, Crosshair, Eye, MessageSquareText, PencilLine, Scale, type LucideIcon } from "lucide-react"
import LearnStartButton from "@/components/LearnStartButton"
import LearnTitle from "@/components/LearnTitle"
import SpotGlow from "@/components/SpotGlow"
import type { AbilityKind } from "@/data/learn/tier1"
import { SUBJECT_EFFECT } from "@/lib/learnEffects"
import type { SourceSplit } from "@/lib/learnRules"
import { CARD_NO_NEEDS, CARD_NO_VIA, COUNT_UP_MS, countUpValue, sourceBlend, timeLine, type CardBlock, type GateCard, type ItemCard } from "@/lib/learnCard"
import { prefersReducedMotion } from "@/lib/learnMotion"
import { ANSWER_WAIT_MS, answerLock, answerLockText, endGate, type AnswerLock, type ButtonAction, type ButtonMode, type EndGate } from "@/lib/learnStart"
import type { TextPart } from "@/lib/learnView"
import { guideHash } from "@/lib/screens"
import type { LearnWriteResult } from "@/lib/useLearnState"
import { useLearnFinish } from "@/lib/useLearnFinish"

// AB:LEARN.CARD-VIEW:START
// The item card of the Learn screen (Packet 12B2, DECISIONS_LEARN.md 19d and 19j, the layout page ASHBORN_Learn_item_card_layout_CP9.html for the places of the tiles, the preview page ASHBORN_Learn_subjects_item_card.html for the motion): the way back and the arrows, the title, what you will learn
// (with the (i) button for the longer explanation), what you should be able to do, where to learn it, the check with its answer hidden until opened, the Windows note when there is one (not a tile: a red ! button in the bar that opens a small card, DECISIONS_LEARN.md 19l), and the time line.
// Read only unless the Learn screen hands it `learn` (Packet B2: the Start / End button in the foot, LearnStartButton.tsx, and the lock on the answer); without it there is no Start and no Done. Everything is drawn from the ItemCard that src/lib/learnCard.ts returns; text is drawn as React text, never as raw HTML.
// The state of the card is three switches: whether the answer is open, whether the longer explanation is open, and whether either was ever touched (data-touched: only then does a swap play its little blur, so the first picture does not animate twice). The screen gives the card a new key for each item, so all start closed. The Windows note keeps its own switch inside WindowsNote (closed, shown by the mouse, or kept open by a click).
// THE MOTION (19j). The page says how it arrives with data-enter: "open" (the card was opened from a tile, or from an address: the title letters start 300 ms late so the shared-element move of src/lib/learnTransition.ts can land first, the ghost number counts up, the tiles come in one after the other) or "step" (a person stepped from one item to the next with the arrows: a thing done again and again, so the title is still, the number does not count and the tiles come in quickly).
// Every tile that comes in carries its place in --ab-learn-n (the bar is 0, the foot is the last); the css turns the place into a delay. The five tiles and the title tile carry data-spot="glow" and end with SpotGlow (CONNECTIONS.md C76). With less motion nothing moves (the css and prefersReducedMotion agree, C76).
// The look is the part of src/learn.css that has the same tag. See CONNECTIONS.md C78 and C79.
export type CardEnter = "open" | "step"

// The title letters of an opened card start this long after the card is shown, so the shared-element move can land first (the preview page used 300).
export const TITLE_START_MS = 300

const ABILITY_ICON: Record<AbilityKind, LucideIcon> = {
  write: PencilLine,
  predict: Crosshair,
  read: Eye,
  fix: Bug,
  say: MessageSquareText,
  pick: Scale,
}

function Parts({ parts }: { parts: readonly TextPart[] }) {
  return (
    <>
      {parts.map((part, i) =>
        part.code ? (
          <code key={i} className="ab-learn-code">
            {part.text}
          </code>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </>
  )
}

// The place of a tile in the order they come in (read by the css as --ab-learn-n).
function place(n: number): CSSProperties {
  return { "--ab-learn-n": n } as CSSProperties
}

// The big outline number behind the title. When it is played it counts up from 0 to the number of the item (as the preview page does).
// What is shown is the real number unless a count for THIS number is running, so a browser that cannot play it, less motion, a step and the tests all show the right one, and a number that changes on the same card never shows the old one.
// A count that is going to play starts as "0" in the first picture (the state begins there), so the real number is never seen for one frame; the effect then only asks for the next frames.
type Count = { value: string; text: string }

function countable(value: string, play: boolean): boolean {
  const n = Number(value)
  return play && Number.isFinite(n) && n >= 2 && !prefersReducedMotion() && typeof window.requestAnimationFrame === "function"
}

function Ghost({ value, play }: { value: string; play: boolean }) {
  const [count, setCount] = useState<Count | null>(() => (countable(value, play) ? { value, text: "0" } : null))
  useEffect(() => {
    if (!countable(value, play)) return undefined
    const n = Number(value)
    const start = performance.now()
    let frame = 0
    const tick = (now: number): void => {
      const elapsed = now - start
      if (elapsed >= COUNT_UP_MS) {
        setCount(null)
        return
      }
      setCount({ value, text: countUpValue(n, elapsed) })
      frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [value, play])
  return (
    <div className="ab-learn-cghost" aria-hidden="true">
      {count !== null && count.value === value ? count.text : value}
    </div>
  )
}

// The lists of the card are grids (the number in the first column, the words in the second), so the words of a line must be ONE element: a line that holds `code` is several pieces
// (text, code, text), and pieces placed straight in the grid would each take a cell of their own and break the line apart. The same is why the ability lines wrap their words in a span.
function Blocks({ blocks }: { blocks: readonly CardBlock[] }) {
  return (
    <>
      {blocks.map((block, i) => {
        if (block.kind === "code") {
          return (
            <pre key={i} className="ab-learn-cpre">
              <code>{block.text}</code>
            </pre>
          )
        }
        if (block.kind === "p") {
          return (
            <p key={i} className="ab-learn-cp">
              <Parts parts={block.parts} />
            </p>
          )
        }
        const lines = block.items.map((parts, n) => (
          <li key={n}>
            <span>
              <Parts parts={parts} />
            </span>
          </li>
        ))
        return block.numbered ? (
          <ol key={i} className="ab-learn-csteps" data-kind="numbered">
            {lines}
          </ol>
        ) : (
          <ul key={i} className="ab-learn-csteps" data-kind="list">
            {lines}
          </ul>
        )
      })}
    </>
  )
}

function CourseraMark() {
  return (
    <svg className="ab-learn-ccm" viewBox="0 0 48 48" role="img" aria-label="Coursera">
      <circle cx="24" cy="24" r="23" fill="#0056d2" />
      <path d="M33.5 18.2A11.5 11.5 0 1 0 33.5 29.8" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
    </svg>
  )
}

type StepLinkProps = { href: string | null; label: string; mark: string; step: "prev" | "next" }

function StepLink({ href, label, mark, step }: StepLinkProps) {
  if (href === null) {
    return (
      <span className="ab-learn-sq" data-step={step} aria-disabled="true" aria-label={label}>
        {mark}
      </span>
    )
  }
  return (
    <a className="ab-learn-sq" data-step={step} href={href} aria-label={label}>
      {mark}
    </a>
  )
}

// THE WINDOWS NOTE (DECISIONS_LEARN.md 19l). It is not a tile: where an item has one, the bar of the card holds a red ! button, and the note shows in a small card that hangs from the bar, so every item has the same five tiles.
// Three states: closed; "hover" (the mouse is over the button or the note, it closes when the mouse leaves); "pinned" (a click, a tap or Enter: it stays until the button is pressed again, Escape, a press outside, or the focus goes to another control).
// A touch never opens it by hovering (a tap sends the pointer events and then the click, and the click is the one that counts). Escape closes the note FIRST: while it is open a listener on window, in the capture phase, takes the Escape before LearnScreen.tsx can use it to leave the card.
// The note is drawn only while it is open. It sits inside the same box as the button, so the pointer can go from the button to the note without the note closing (the css leaves no gap between them).
type NoteState = "closed" | "hover" | "pinned"

function WindowsNote({ id, blocks }: { id: string; blocks: readonly CardBlock[] }) {
  const [state, setState] = useState<NoteState>("closed")
  const wrapRef = useRef<HTMLDivElement>(null)
  const open = state !== "closed"
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return
      event.stopImmediatePropagation()
      setState("closed")
    }
    const onPress = (event: Event): void => {
      const wrap = wrapRef.current
      if (wrap !== null && event.target instanceof Node && wrap.contains(event.target)) return
      setState((now) => (now === "pinned" ? "closed" : now))
    }
    window.addEventListener("keydown", onKey, true)
    document.addEventListener("pointerdown", onPress, true)
    return () => {
      window.removeEventListener("keydown", onKey, true)
      document.removeEventListener("pointerdown", onPress, true)
    }
  }, [open])
  const popId = `ab-learn-winpop-${id}`
  const headId = `ab-learn-winhead-${id}`
  return (
    <div
      ref={wrapRef}
      className="ab-learn-cwinwrap"
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setState((now) => (now === "closed" ? "hover" : now))
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "touch") setState((now) => (now === "hover" ? "closed" : now))
      }}
      onBlur={(event) => {
        const next = event.relatedTarget
        if (next instanceof Node && !event.currentTarget.contains(next)) setState("closed")
      }}
    >
      <button
        type="button"
        className="ab-learn-cwinbtn"
        aria-label="Windows note"
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        data-on={open ? "true" : undefined}
        onClick={() => setState((now) => (now === "pinned" ? "closed" : "pinned"))}
      >
        !
      </button>
      {open ? (
        <div id={popId} className="ab-learn-cwinpop" role="group" aria-labelledby={headId}>
          <div id={headId} className="ab-learn-ch2">
            Windows note
          </div>
          <div className="ab-learn-cwinbody">
            <Blocks blocks={blocks} />
          </div>
        </div>
      ) : null}
    </div>
  )
}

// What the card needs to START, END and UNDO the item (Packet B2, chunk 4): worked out by the Learn screen from the state of the database (useLearnState). Without it (null or not given) the card is
// the read-only card of Packet 12B2: no button, no lock on the answer.
export type CardLearn = {
  mode: ButtonMode // learnStart.buttonMode(itemStatus)
  startedAtMs: number | null // the SERVER's time of the Start of this item, or null (not started)
  source?: SourceSplit | null // the first-pass time of the item split by source (Coursera, own, other), or null when the time is not known: the blend bar under the time line
  firstPassSeconds: number | null // the first-pass time of the item when it is KNOWN (the time line and the soft warning before End); null when it is not (not read yet, or the read failed): the time line says the range alone and End never warns
  ready: boolean // the first read of the database has worked; before that nothing can be started
  problem: string | null // the plain words of a read that failed, or null
  serverNowMs: () => number | null // the server's clock now (the answer lock runs on it, never on the phone's clock)
  onAction: (action: ButtonAction) => Promise<LearnWriteResult> // Start, End and Undo: the Learn screen sends them to the database
}

export type LearnItemCardProps = { card: ItemCard; backRef: RefObject<HTMLAnchorElement | null>; enter?: CardEnter; learn?: CardLearn | null }

const OPEN_LOCK: AnswerLock = { kind: "open" }

export default function LearnItemCard({ card, backRef, enter = "open", learn = null }: LearnItemCardProps) {
  const [revealed, setRevealed] = useState(false)
  // THE ANSWER LOCK (learnStart.ts, PLAN pick 4): while the item is started and not done the answer opens ANSWER_WAIT_MS after the server's time of Start, and End needs the answer opened once in THIS view
  // (seenRef; the card is made new for every item, so it starts false). The seconds are never counted: every second the card only asks the server clock again (serverNowMs) and draws what is left.
  const seenRef = useRef(false)
  const [, setTick] = useState(0)
  const lock: AnswerLock = learn === null ? OPEN_LOCK : answerLock(learn.mode, learn.startedAtMs, learn.serverNowMs())
  const waiting = lock.kind === "waiting"
  useEffect(() => {
    if (!waiting) return undefined
    const timer = window.setInterval(() => setTick((n) => n + 1), 1000)
    return () => window.clearInterval(timer)
  }, [waiting])
  const answerLocked = lock.kind !== "open" && !revealed // a button that closes the answer is never locked
  const lockText = answerLocked ? answerLockText(lock) : null
  const waitDone = lock.kind === "waiting" ? Math.min(1, Math.max(0, 1 - lock.remainingMs / ANSWER_WAIT_MS)) : 0
  const getEndGate = (): EndGate =>
    learn === null ? { allowed: true } : endGate(answerLock(learn.mode, learn.startedAtMs, learn.serverNowMs()), seenRef.current)
  // THE FINISH (learnFinish.ts, useLearnFinish.ts, PLAN pick 7): the lasting look of a finished item is css on data-fin; the stamp, the sweep, the sparks and the ring are played once, when an End is answered with ok.
  const { titleRef, stampRef, sweepRef, wellRef, layerRef, wrap: watchWrite } = useLearnFinish(learn === null ? null : learn.mode)
  const blend = learn === null ? null : sourceBlend(learn.source ?? null)
  const finished = learn !== null && learn.mode === "finished"
  const [briefOpen, setBriefOpen] = useState(false)
  const [touched, setTouched] = useState(false)
  const brief = card.brief
  const toggleAnswer = (): void => {
    setTouched(true)
    if (!revealed) seenRef.current = true
    setRevealed((on) => !on)
  }
  const toggleBrief = (): void => {
    setTouched(true)
    setBriefOpen((on) => !on)
  }
  // UNDO A START (Packet C1c, CONNECTIONS.md C88): once the database has accepted it, the item is as if it had not been started, so the card forgets that the answer was opened (the check is shown again,
  // and a new Start needs its own look at the answer before End). A refused undo (time is logged) changes nothing here: the item is still started.
  const forgetOnUndoStart =
    (send: (action: ButtonAction) => Promise<LearnWriteResult>) =>
    async (action: ButtonAction): Promise<LearnWriteResult> => {
      const result = await send(action)
      if (action === "undo-start" && result.ok) {
        seenRef.current = false
        setRevealed(false)
      }
      return result
    }
  return (
    <div className="ab-learn-page ab-learn-cardpage" data-card={card.id} data-enter={enter}>
      <div className="ab-learn-cardbar" style={place(0)}>
        <a ref={backRef} className="ab-learn-back" href={guideHash(card.subject)}>
          {`\u2190 ${card.subjectName}`}
        </a>
        <span className="ab-learn-sp" />
        {card.windows === null ? null : <WindowsNote id={card.id} blocks={card.windows} />}
        <span className="ab-learn-cap ab-learn-pos">{`${card.position} / ${card.total}`}</span>
        <StepLink href={card.prev === null ? null : guideHash(card.subject, card.prev)} label="Previous item" mark={"\u2039"} step="prev" />
        <StepLink
          href={card.next === null || card.nextLocked ? null : guideHash(card.subject, card.next)}
          label={card.nextIsGate ? (card.nextLocked ? "Gate, locked" : "Gate") : "Next item"}
          mark={"\u203a"}
          step="next"
        />
      </div>
      <div className="ab-learn-cgrid">
        <section
          ref={titleRef}
          className="ab-learn-ctile ab-learn-ctitle"
          data-size={card.titleSize}
          data-fin={finished ? "true" : undefined}
          data-spot="glow"
          aria-label="This item"
        >
          <Ghost value={card.ghost} play={enter === "open"} />
          {learn === null ? null : (
            <>
              <span ref={sweepRef} className="ab-learn-cfinsweep" aria-hidden="true" />
              <span ref={stampRef} className="ab-learn-cstamp" aria-hidden="true">
                Finished
              </span>
            </>
          )}
          <div className="ab-learn-cscroll">
            <div className="ab-learn-ccode">{card.code}</div>
            <LearnTitle text={card.title} effect={SUBJECT_EFFECT[card.subject]} baseMs={enter === "open" ? TITLE_START_MS : 0} still={enter === "step"} />
            <div className="ab-learn-ccrumb">{card.crumb}</div>
            <div className="ab-learn-cneeds">
              <span className="ab-learn-cneedcap">Needs first</span>
              {card.needs.length === 0 ? (
                <span className="ab-learn-cnone">{CARD_NO_NEEDS}</span>
              ) : (
                card.needs.map((need) => (
                  <a key={need.href + need.label + need.hard} className="ab-learn-cneed" href={need.href} data-hard={need.hard ? "true" : "false"}>
                    <b>{need.label}</b>
                    {need.hard ? null : <i className="ab-learn-chint">hint</i>}
                    <span>
                      <Parts parts={need.why} />
                    </span>
                  </a>
                ))
              )}
            </div>
          </div>
          <SpotGlow />
        </section>

        <section
          className="ab-learn-ctile"
          data-spot="glow"
          data-touched={touched ? "true" : undefined}
          style={place(1)}
          aria-labelledby={`ab-learn-learn-${card.id}`}
        >
          <div className="ab-learn-chead">
            <h2 className="ab-learn-ch2" id={`ab-learn-learn-${card.id}`}>
              In this item you will learn
            </h2>
            <em className="ab-learn-cdraft">draft</em>
            {brief === null ? null : (
              <button
                type="button"
                className="ab-learn-cinfo"
                aria-expanded={briefOpen}
                aria-label={briefOpen ? "Back to the lines" : "Longer explanation of the concepts"}
                data-on={briefOpen ? "true" : undefined}
                onClick={toggleBrief}
              >
                {briefOpen ? "\u00d7" : "i"}
              </button>
            )}
          </div>
          {briefOpen && brief !== null ? (
            <div key="brief" className="ab-learn-cbrief ab-learn-cswap">
              <h3 className="ab-learn-ch3">The idea of this region</h3>
              <p className="ab-learn-cp">
                <Parts parts={brief.idea} />
              </p>
              {brief.sections.map((section, i) => (
                <Fragment key={i}>
                  <h3 className="ab-learn-ch3">{section.title}</h3>
                  <p className="ab-learn-cp">
                    <Parts parts={section.parts} />
                  </p>
                </Fragment>
              ))}
            </div>
          ) : (
            <ol key="lines" className="ab-learn-clines ab-learn-cswap">
              {card.learn.map((parts, i) => (
                <li key={i}>
                  <span>
                    <Parts parts={parts} />
                  </span>
                </li>
              ))}
            </ol>
          )}
          <SpotGlow />
        </section>

        <section className="ab-learn-ctile" data-spot="glow" style={place(2)} aria-labelledby={`ab-learn-able-${card.id}`}>
          <div className="ab-learn-chead">
            <h2 className="ab-learn-ch2" id={`ab-learn-able-${card.id}`}>
              By the end you should be able to
            </h2>
          </div>
          <ul className="ab-learn-cabil">
            {card.ability.map((line, i) => {
              const Icon = ABILITY_ICON[line.kind]
              return (
                <li key={i} data-kind={line.kind}>
                  <span className="ab-learn-cic" aria-hidden="true">
                    <Icon size={19} strokeWidth={1.8} />
                  </span>
                  <span>
                    <Parts parts={line.parts} />
                  </span>
                </li>
              )
            })}
          </ul>
          <SpotGlow />
        </section>

        <section className="ab-learn-ctile ab-learn-csrc" data-spot="glow" style={place(3)} aria-labelledby={`ab-learn-where-${card.id}`}>
          <div className="ab-learn-chead">
            <h2 className="ab-learn-ch2" id={`ab-learn-where-${card.id}`}>
              Where to learn
            </h2>
            <em className="ab-learn-cdraft">draft</em>
          </div>
          <div className="ab-learn-cscroll">
            {card.via === null ? (
              <p className="ab-learn-cnone">{CARD_NO_VIA}</p>
            ) : (
              <>
                <div className="ab-learn-cwhere">
                  <CourseraMark />
                  <div>
                    <b>{card.via.course}</b>
                    <small>{card.via.where}</small>
                  </div>
                </div>
                <div className="ab-learn-ctags">
                  {card.via.tags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
              </>
            )}
            {card.readings.length === 0 ? null : (
              <ul className="ab-learn-cread">
                {card.readings.map((reading) => (
                  <li key={reading.url}>
                    <a href={reading.url} target="_blank" rel="noopener noreferrer">
                      {reading.title}
                    </a>
                    <small>{reading.note}</small>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <SpotGlow />
        </section>

        <section
          className="ab-learn-ctile ab-learn-ccheck"
          data-spot="glow"
          data-open={revealed ? "true" : "false"}
          data-touched={touched ? "true" : undefined}
          style={place(4)}
          aria-labelledby={`ab-learn-check-${card.id}`}
        >
          <div className="ab-learn-chead">
            <h2 className="ab-learn-ch2" id={`ab-learn-check-${card.id}`}>
              {revealed ? "The answer" : "The check"}
            </h2>
          </div>
          <div className="ab-learn-cqa" aria-live="polite">
            <div key={revealed ? "answer" : "check"} className="ab-learn-cswap">
              <Blocks blocks={revealed ? card.answer : card.check} />
            </div>
          </div>
          <button
            type="button"
            className="ab-learn-cbtn"
            aria-expanded={revealed}
            disabled={answerLocked}
            data-lock={answerLocked ? lock.kind : undefined}
            style={answerLocked && lock.kind === "waiting" ? ({ "--ab-learn-wait": waitDone } as CSSProperties) : undefined}
            onClick={toggleAnswer}
          >
            {lockText ?? (revealed ? "Back to the check" : "Reveal the answer")}
          </button>
          <SpotGlow />
        </section>
      </div>
      <div className="ab-learn-cfoot" style={place(6)} data-learn={learn === null ? undefined : "true"}>
        <span className="ab-learn-cap">Time</span>
        <span className="ab-learn-ctime">
          {learn === null ? card.time : timeLine(learn.firstPassSeconds)}
          {blend === null ? null : (
            <span
              className="ab-learn-cblend"
              role="img"
              aria-label={blend.label}
              title={blend.label}
              data-src={blend.kind}
              style={{ "--ab-learn-co": `${blend.coursera}%` } as CSSProperties}
            />
          )}
        </span>
        {learn === null ? null : (
          <>
            <span className="ab-learn-sp" />
            <LearnStartButton
              itemId={card.id}
              mode={learn.mode}
              firstPassSeconds={learn.firstPassSeconds}
              getEndGate={getEndGate}
              onAction={forgetOnUndoStart(watchWrite(learn.onAction))}
              wellRef={wellRef}
              disabled={!learn.ready}
            />
          </>
        )}
      </div>
      {learn === null || learn.problem === null ? null : (
        <p className="ab-learn-cproblem" role="status">
          {learn.problem}
        </p>
      )}
      {learn === null ? null : <span ref={layerRef} className="ab-learn-cspk" aria-hidden="true" />}
    </div>
  )
}
// THE GATE PAGE (Packet 12G1). A gate has its tile in the grid of its region and its own tag (PYG-1). Its page is EMPTY on purpose: it says which gate it is and nothing else, because what a gate page shows is planned later. It uses the same title tile as an item card (class ab-learn-ctitle), so the card opens and closes with the same move.
export type LearnGatePageProps = { gate: GateCard; backRef: RefObject<HTMLAnchorElement | null>; enter?: CardEnter }

export function LearnGatePage({ gate, backRef, enter = "open" }: LearnGatePageProps) {
  return (
    <div className="ab-learn-page ab-learn-cardpage" data-card={gate.id} data-enter={enter}>
      <div className="ab-learn-cardbar" style={place(0)}>
        <a ref={backRef} className="ab-learn-back" href={guideHash(gate.subject)}>
          {`\u2190 ${gate.subjectName}`}
        </a>
        <span className="ab-learn-sp" />
        <StepLink href={gate.prev === null ? null : guideHash(gate.subject, gate.prev)} label="Previous item" mark={"\u2039"} step="prev" />
        <StepLink href={null} label="Next item" mark={"\u203a"} step="next" />
      </div>
      <div className="ab-learn-cgrid">
        <section className="ab-learn-ctile ab-learn-ctitle" data-size={gate.titleSize} data-spot="glow" aria-label="This gate">
          <Ghost value={gate.ghost} play={enter === "open"} />
          <div className="ab-learn-cscroll">
            <div className="ab-learn-ccode">{gate.code}</div>
            <LearnTitle text={gate.title} effect={SUBJECT_EFFECT[gate.subject]} baseMs={enter === "open" ? TITLE_START_MS : 0} still={enter === "step"} />
            <div className="ab-learn-ccrumb">{gate.crumb}</div>
          </div>
          <SpotGlow />
        </section>
      </div>
    </div>
  )
}
// AB:LEARN.CARD-VIEW:END
