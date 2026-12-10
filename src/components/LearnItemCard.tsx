import { Fragment, Suspense, lazy, useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react"
import { Bug, Check, Crosshair, Eye, Flag, Lock, MessageSquareText, PencilLine, Scale, type LucideIcon } from "lucide-react"
import ExternalLink from "@/components/ExternalLink"
import HoldButton from "@/components/HoldButton"
import LearnStartButton from "@/components/LearnStartButton"
import LearnTitle from "@/components/LearnTitle"
import SpotGlow from "@/components/SpotGlow"
import type { AbilityKind } from "@/data/learn/tier1"
import { SUBJECT_EFFECT } from "@/lib/learnEffects"
import type { SourceSplit } from "@/lib/learnRules"
import {
  CARD_NO_NEEDS,
  CARD_NO_VIA,
  READING_KIND_WORDS,
  COUNT_UP_MS,
  GATE_LAST,
  GATE_NO_NEEDS,
  countUpValue,
  dayWords,
  gateButton,
  sourceBlend,
  timeLine,
  titleSize as sizeOfTitle,
  type CardBlock,
  type GateButtonMode,
  type GateButtonStep,
  type GateCard,
  type ItemCard,
} from "@/lib/learnCard"
import { hasGateDoc, loadGateDoc, prefetchGateDoc, savingData } from "@/lib/learnGateDoc"
import { prefersReducedMotion } from "@/lib/learnMotion"
import { ANSWER_WAIT_MS, HOLD_MS, answerLock, answerLockText, endGate, type AnswerLock, type ButtonAction, type ButtonMode, type EndGate } from "@/lib/learnStart"
import type { TextPart } from "@/lib/learnView"
import { guideHash } from "@/lib/screens"
import type { LearnWriteResult } from "@/lib/useLearnState"
import type { SceneState } from "@/lib/sceneRuntime"
import { useGateDoc } from "@/lib/useGateDoc"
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
  // The arrow of the last item of a region leads to its gate: fetch the text of that gate now, quietly, with the three pieces every gate shares (prefetchGate below: not on data-saver, not when it has no document, never the scene).
  const gateAhead = card.nextIsGate ? card.next : null
  useEffect(() => {
    prefetchGate(gateAhead)
  }, [gateAhead])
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
        {/* The right side of the bar is ONE group (the Windows note, the count and the two arrows), so that learn.css can keep it clear of the Menu button and, on a phone, put it on a row of its own. */}
        <div className="ab-learn-barend">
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
                    {/* The course name AND the lesson words are one link (Hari, 10 Dec: a click on the lesson did nothing). */}
                    {card.via.url === null ? (
                      <>
                        <b>{card.via.course}</b>
                        <small>{card.via.where}</small>
                      </>
                    ) : (
                      <ExternalLink className="ab-learn-ccourse" href={card.via.url}>
                        <b>{card.via.course}</b>
                        <small>{card.via.where}</small>
                      </ExternalLink>
                    )}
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
                    <span className="ab-learn-ckind" data-kind={reading.kind}>
                      {READING_KIND_WORDS[reading.kind]}
                    </span>
                    <ExternalLink href={reading.url}>{reading.title}</ExternalLink>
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
// THE GATE PAGE (Packet 12G1 made it empty; Packet D fills it, DECISIONS_LEARN.md 19u). A gate has its tile in the grid of its region and its own tag (PYG-1). It uses the same title tile as an item card (class ab-learn-ctitle), so the card opens and closes with the same move.
// Three tiles and a foot. The TITLE tile also holds what the task USES (chips: a plain word, or a link when the word is an item, as NumPy and pandas are; the words of a chip sit in ONE span, because a chip is a flex box and would drop the spaces round a piece of code). The TASK tile holds the task and the answer, hidden until it is opened (the same Reveal button as the check of an item, but never locked
// by a wait: a gate has no clock). The NEXT tile says which region comes after the gate and what it needs from other subjects (chips that jump there). The foot holds the time line and the Pass button.
// THE PASS BUTTON passes the gate with a hold of HOLD_MS. It is shut until the answer has been opened once in THIS view (the page is made new for every gate, so it starts shut), and while the items of the region are not done (it says why). A pass is final (19o): nothing here takes it back,
// and there is no soft warning. It shows only what the database has said: after every write the HoldButton is made new, and "passed" comes only from the facts the Learn screen hands in (gate.status).
// Without `learn` (null or not given) the page is read only: the Pass button is not drawn.
export type GateLearn = {
  ready: boolean // the first read of the database has worked; before that nothing can be passed
  problem: string | null // the plain words of a read that failed, or null
  onPass: () => Promise<LearnWriteResult> // the write (learn_gate_pass)
}

export type LearnGatePageProps = { gate: GateCard; backRef: RefObject<HTMLAnchorElement | null>; enter?: CardEnter; learn?: GateLearn | null }

const PASS_NOTE_MS = 5000
const PASS_DIM = { bg: "color-mix(in srgb, var(--ab-learn-dim) 8%, transparent)", text: "var(--ab-learn-dim)", fill: "#5b6270", fillText: "#ffffff" }
const PASS_LOOK: Record<GateButtonMode, { bg: string; text: string; fill: string; fillText: string }> = {
  locked: PASS_DIM,
  closed: PASS_DIM,
  ready: { bg: "color-mix(in srgb, var(--ab-learn-s) 10%, transparent)", text: "var(--ab-learn-s)", fill: "#2f9e6b", fillText: "#ffffff" },
  passed: { bg: "rgba(82, 217, 140, 0.12)", text: "#52d98c", fill: "#5b6270", fillText: "#ffffff" },
}

// The same four modes on a page with the paper look: ink on paper while it is shut, the navy and teal of the gate when it is ready, the green of the target once it is passed.
const PAPER_DIM = { bg: "color-mix(in srgb, #221e11 9%, transparent)", text: "#5c5744", fill: "#5b6270", fillText: "#ffffff" }
const PAPER_PASS_LOOK: Record<GateButtonMode, { bg: string; text: string; fill: string; fillText: string }> = {
  locked: PAPER_DIM,
  closed: PAPER_DIM,
  ready: { bg: "#0d1b2a", text: "#5ad1c8", fill: "#14532d", fillText: "#b6f5cf" },
  passed: { bg: "#14532d", text: "#b6f5cf", fill: "#0d1b2a", fillText: "#5ad1c8" },
}

type PassNote = { kind: "error" | "busy"; text: string }

function GatePassButton({ step, ready, onPass, paper = false }: { step: GateButtonStep; ready: boolean; onPass: () => Promise<LearnWriteResult>; paper?: boolean }) {
  const [nonce, setNonce] = useState(0)
  const [note, setNote] = useState<PassNote | null>(null)
  const [shake, setShake] = useState<"a" | "b" | null>(null)
  const pending = useRef(false)
  const mounted = useRef(true)
  const timer = useRef(0)
  // A HoldButton keeps the callbacks of the render in which the press began, so the hold reads what is true NOW from here.
  const latest = useRef({ onPass, mode: step.mode })
  useEffect(() => {
    latest.current = { onPass, mode: step.mode }
  })
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      window.clearTimeout(timer.current)
    }
  }, [])
  const onHold = async (): Promise<void> => {
    if (pending.current || latest.current.mode !== "ready") {
      setNonce((n) => n + 1)
      return
    }
    pending.current = true
    window.clearTimeout(timer.current)
    setNote({ kind: "busy", text: "Saving\u2026" })
    let result: LearnWriteResult
    try {
      result = await latest.current.onPass()
    } catch {
      result = { ok: false, kind: "UNKNOWN", text: "Something went wrong. Try again." }
    }
    pending.current = false
    if (!mounted.current) return
    setNonce((n) => n + 1) // the HoldButton is made new: empty fill, the words of the mode the page hands in
    if (result.ok) {
      setNote(null)
      return
    }
    setShake((s) => (s === "a" ? "b" : "a"))
    setNote({ kind: "error", text: result.text })
    timer.current = window.setTimeout(() => setNote(null), PASS_NOTE_MS)
  }
  const look = (paper ? PAPER_PASS_LOOK : PASS_LOOK)[step.mode]
  const icon = step.mode === "locked" || step.mode === "closed" ? <Lock size={18} strokeWidth={2} aria-hidden="true" /> : step.mode === "passed" ? <Check size={18} strokeWidth={2.4} aria-hidden="true" /> : <Flag size={18} strokeWidth={2} aria-hidden="true" />
  return (
    <div className="ab-learn-sb" data-pass={step.mode} data-note={note?.kind} data-shake={shake ?? undefined}>
      <span className="ab-learn-sbwell">
        <HoldButton
          key={`${step.mode}:${nonce}`}
          className="ab-learn-sbbtn"
          size="lg"
          radius={999}
          holdTime={HOLD_MS}
          backgroundColor={look.bg}
          textColor={look.text}
          fillColor={look.fill}
          fillTextColor={look.fillText}
          doneLabel={"Saving\u2026"}
          resetAfter={0}
          disabled={!ready || step.mode !== "ready"}
          onHold={() => void onHold()}
        >
          <span className="ab-learn-sbmain">
            {icon}
            {step.label}
          </span>
          <span className="ab-learn-sbfill">
            Passing
            <Flag size={18} strokeWidth={2} aria-hidden="true" />
          </span>
        </HoldButton>
      </span>
      <span className="ab-learn-sbline" aria-live="polite">
        <span className="ab-learn-sbhint">{note === null ? step.line : note.text}</span>
      </span>
    </div>
  )
}

// The pieces of the gate page, drawn the same on the old page (tiles) and on the page that is read (a gate with a document).
function GateTitleTile({ gate, title, enter }: { gate: GateCard; title: string; enter: CardEnter }) {
  return (
    <section className="ab-learn-ctile ab-learn-ctitle" data-size={sizeOfTitle(title)} data-spot="glow" aria-label="This gate">
      <Ghost value={gate.ghost} play={enter === "open"} />
      <div className="ab-learn-cscroll">
        <div className="ab-learn-ccode">{gate.code}</div>
        <LearnTitle key={title} text={title} effect={SUBJECT_EFFECT[gate.subject]} baseMs={enter === "open" ? TITLE_START_MS : 0} still={enter === "step"} />
        <div className="ab-learn-ccrumb">{gate.crumb}</div>
        <div className="ab-learn-cneeds">
          <span className="ab-learn-cneedcap">Uses</span>
          {gate.uses.map((use, i) =>
            use.href === null ? (
              <span key={i} className="ab-learn-cuse">
                <span>
                  <Parts parts={use.parts} />
                </span>
              </span>
            ) : (
              <a key={i} className="ab-learn-cuse" href={use.href} data-link="true">
                <span>
                  <Parts parts={use.parts} />
                </span>
              </a>
            ),
          )}
        </div>
      </div>
      <SpotGlow />
    </section>
  )
}

function GateNextTile({ gate, at }: { gate: GateCard; at: number }) {
  const lastGate = gate.next.href === null && gate.next.words === GATE_LAST
  return (
    <section className="ab-learn-ctile ab-learn-cnext" data-spot="glow" style={place(at)} aria-labelledby={`ab-learn-next-${gate.id}`}>
      <div className="ab-learn-chead">
        <h2 className="ab-learn-ch2" id={`ab-learn-next-${gate.id}`}>
          After this gate
        </h2>
      </div>
      <div className="ab-learn-cscroll">
        {gate.next.href === null ? (
          <p className="ab-learn-cnone">{gate.next.words}</p>
        ) : (
          <a className="ab-learn-cnextlink" href={gate.next.href}>
            {gate.next.words}
          </a>
        )}
        {lastGate ? null : (
          <div className="ab-learn-cneeds">
            <span className="ab-learn-cneedcap">Needs next</span>
            {gate.needsNext.length === 0 ? (
              <span className="ab-learn-cnone">{GATE_NO_NEEDS}</span>
            ) : (
              gate.needsNext.map((need) => (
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
        )}
      </div>
      <SpotGlow />
    </section>
  )
}

function GateBar({ gate, backRef, arrows = true }: { gate: GateCard; backRef: RefObject<HTMLAnchorElement | null>; arrows?: boolean }) {
  return (
    <div className="ab-learn-cardbar" style={place(0)}>
      <a ref={backRef} className="ab-learn-back" href={guideHash(gate.subject)}>
        {`\u2190 ${gate.subjectName}`}
      </a>
      <span className="ab-learn-sp" />
      {arrows ? (
        <div className="ab-learn-barend">
          <StepLink href={gate.prev === null ? null : guideHash(gate.subject, gate.prev)} label="Previous item" mark={"\u2039"} step="prev" />
          <StepLink href={null} label="Next item" mark={"\u203a"} step="next" />
        </div>
      ) : null}
    </div>
  )
}

// The foot of a gate page: the Pass button, and on a paper gate that is passed the stamp. There is no time in it (the owner, 3 Dec 2026: a gate can take more or less time than any number said here, so the page says none; DECISIONS_LEARN.md 19y). data-rail marks it as the Pass entry of the contents list of a paper gate.
function GateFoot({ step, learn, at, paper = false, stamp = null }: { step: GateButtonStep; learn: GateLearn | null; at: number; paper?: boolean; stamp?: ReactNode }) {
  if (learn === null) return null
  return (
    <div className="ab-learn-cfoot" style={place(at)} data-learn="true" data-rail="pass">
      <span className="ab-learn-sp" />
      <GatePassButton step={step} ready={learn.ready} onPass={learn.onPass} paper={paper} />
      {stamp}
    </div>
  )
}

// A gate that has a document (Packet F1, DECISIONS_LEARN.md 19w) is READ down a page: the title tile, the reading column (src/components/LearnGateReading.tsx, loaded only now), After this gate and the foot. The text comes from useGateDoc; the renderer chunk is asked for at the same time, so the two loads run side by side.
// While the text is on its way the column says so, and when the load failed it says so and offers Try again. The title is the title of the hard gate (the title of the old task stays in tier1.ts), and the time line is the seed of that gate's own text.
// A UNIT (Packet F3f) is a lazy piece of the gate page that can ALSO be loaded ahead: unit(load) is the component to draw, with .preload() on it. A unit that is drawn before its chunk has come draws the lazy one (a deep link behaves as it always did: the piece comes in when it arrives);
// a unit that is drawn AFTER preload() has finished draws the real component in its very first render, with nothing to wait for, so the page of a gate can be drawn in one go (gateReady below). Which of the two a mounted unit draws is decided ONCE, when it is mounted:
// a later swap from the lazy one to the real one would be a different component type and would remount a scene that already runs.
type Unit<P extends object> = ((props: P) => ReactNode) & { preload: () => Promise<unknown> }

function unit<P extends object>(load: () => Promise<{ default: (props: P) => ReactNode }>): Unit<P> {
  let loaded: ((props: P) => ReactNode) | null = null
  let pending: Promise<unknown> | null = null
  // One load per unit; a load that failed is not kept, so the next call tries again.
  const preload = (): Promise<unknown> => {
    if (pending === null) {
      pending = load().then(
        (m) => {
          loaded = m.default
        },
        (error: unknown) => {
          pending = null
          throw error
        },
      )
    }
    return pending
  }
  const Lazy = lazy(async () => {
    await preload()
    return { default: loaded ?? ((): ReactNode => null) }
  })
  const View = (props: P): ReactNode => {
    const [Real] = useState(() => loaded)
    return Real === null ? <Lazy {...props} /> : <Real {...props} />
  }
  return Object.assign(View, { preload })
}

const GateReading = unit(() => import("@/components/LearnGateReading"))

// The scene above the title of a hard gate (Packet F2). One unit per gate: opening a gate downloads that gate's scene, its css and its fonts, and nothing of the others. A gate with no entry here has no scene yet.
const GATE_SCENES: Record<string, Unit<{ state: SceneState; instant?: boolean }>> = {
  "PYG-1": unit(() => import("@/components/gateScenes/GateScene1")),
  "PYG-2": unit(() => import("@/components/gateScenes/GateScene2")),
  "PYG-3": unit(() => import("@/components/gateScenes/GateScene3")),
  "PYG-4": unit(() => import("@/components/gateScenes/GateScene4")),
  "PYG-5": unit(() => import("@/components/gateScenes/GateScene5")),
  "PYG-6": unit(() => import("@/components/gateScenes/GateScene6")),
  "PYG-7": unit(() => import("@/components/gateScenes/GateScene7")),
  "PYG-8": unit(() => import("@/components/gateScenes/GateScene8")),
  "PYG-9": unit(() => import("@/components/gateScenes/GateScene9")),
  "PYG-10": unit(() => import("@/components/gateScenes/GateScene10")),
  "PYG-11": unit(() => import("@/components/gateScenes/GateScene11")),
}

// The look of a hard gate (Packet F2). A gate with an entry here is drawn as a paper page: the paper behind it, the bar with the back button only (no arrows), the hero of src/components/LearnGateHero.tsx instead of the dark title tile. The css of the look (src/gateTheme10.css) comes with the scene module above, so a gate with a look needs a scene. badge: the short mark in the pill of the hero (PYG-10 only; the other gates draw their own mark, ADMIT ONE, MATCH DAY, ERROR, seed 7 ..., with a ::before or ::after of their theme file, so their badge here is empty). stamp: the word of the stamp that is hit on the page when the gate is passed (the WD table of the target file).
const GATE_LOOKS: Record<string, { badge: string; stamp: string }> = {
  "PYG-1": { badge: "", stamp: "PASSED" },
  "PYG-2": { badge: "", stamp: "BADGED" },
  "PYG-3": { badge: "", stamp: "ROUTED" },
  "PYG-4": { badge: "", stamp: "JUDGED" },
  "PYG-5": { badge: "", stamp: "DATED" },
  "PYG-6": { badge: "", stamp: "PAIRED" },
  "PYG-7": { badge: "", stamp: "SERVED" },
  "PYG-8": { badge: "", stamp: "FIXED" },
  "PYG-9": { badge: "", stamp: "SHIPPED" },
  "PYG-10": { badge: "\u00b11e-9", stamp: "LEVEL" },
  "PYG-11": { badge: "", stamp: "PROVEN" },
}
const GateHero = unit(() => import("@/components/LearnGateHero"))
// The progress line, the contents list and the stamp of a paper gate (src/components/LearnGateFrame.tsx): one lazy unit, loaded only for a gate that has a look.
const GateRail = unit(async () => ({ default: (await import("@/components/LearnGateFrame")).GateRail }))
const GateStamp = unit(async () => ({ default: (await import("@/components/LearnGateFrame")).GateStamp }))

// Everything the page of a gate needs, asked for in parallel, for the curtain (src/lib/gateCurtain.ts) to wait for: the text, the reading page, the hero, the rail and the stamp, and the scene of THIS gate with its css (the css comes with the chunk of the scene).
// It never rejects: a piece that did not come leaves the page its own error line and Try again. Nothing for a tag that has no document. The fonts of the words are not here (they load when the words are laid out, under the curtain).
function gateReady(tag: string): Promise<void> {
  if (!hasGateDoc(tag)) return Promise.resolve()
  const parts: Promise<unknown>[] = [loadGateDoc(tag), GateReading.preload(), GateHero.preload(), GateRail.preload(), GateStamp.preload()]
  const scene = GATE_SCENES[tag]
  if (scene !== undefined) parts.push(scene.preload())
  return Promise.all(parts.map((part) => part.catch(() => undefined))).then(() => undefined)
}

// A little ahead of a press (a mouse resting on the tile of a gate, a finger going down, the keyboard arriving on it, the last card of a region): the text of the gate and the three pieces every gate shares (reading page, hero, rail and stamp).
// NOT the scene and not the fonts, so opening gate 3 never downloads anything of gate 4. Nothing when the connection wants to save data, nothing for a tag that has no document, never an error on the screen.
function prefetchGate(tag: string | null): void {
  if (tag === null || !hasGateDoc(tag) || savingData()) return
  prefetchGateDoc(tag)
  for (const piece of [GateReading, GateHero, GateRail, GateStamp]) piece.preload().catch(() => undefined)
}

// The HoldButton says "holding" on its own button (data-phase) and has no event for it, so the page watches that one attribute below its own root, with ONE MutationObserver that is removed when the page goes. It is how the scene knows the 1.5 s hold has begun.
function useHolding(root: RefObject<HTMLElement | null>): boolean {
  const [holding, setHolding] = useState(false)
  useEffect(() => {
    const el = root.current
    if (el === null) return undefined
    const read = (): void => setHolding(el.querySelector('.ab-learn-sbbtn[data-phase="holding"]') !== null)
    const watch = new MutationObserver(read)
    watch.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-phase"] })
    return () => watch.disconnect()
  }, [root])
  return holding
}

function GateWait({ text, retry }: { text: string; retry: (() => void) | null }) {
  return (
    <div className="ab-learn-gwait" role="status">
      <p className="ab-learn-cnone">{text}</p>
      {retry === null ? null : (
        <button type="button" className="ab-learn-cbtn" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  )
}

export function LearnGatePage({ gate, backRef, enter = "open", learn = null }: LearnGatePageProps) {
  const [revealed, setRevealed] = useState(false)
  const [seen, setSeen] = useState(false) // the answer has been opened once in this view
  const [touched, setTouched] = useState(false)
  const pageRef = useRef<HTMLDivElement>(null)
  const holding = useHolding(pageRef)
  const docState = useGateDoc(gate.id)
  const read = docState.status !== "none"
  useEffect(() => {
    if (read) GateReading.preload().catch(() => undefined)
  }, [read])
  const toggleAnswer = (): void => {
    setTouched(true)
    if (!revealed) setSeen(true)
    setRevealed((on) => !on)
  }
  const step = gateButton(gate.status, gate.reason, gate.passedDay, seen)
  const [openedPassed] = useState(() => step.mode === "passed") // a gate that is already passed when the page opens shows the finished frame at once
  const Scene = GATE_SCENES[gate.id]
  const sceneState: SceneState = step.mode === "passed" ? "done" : step.mode === "ready" ? (holding ? "hold" : "ready") : "closed"
  const problem =
    learn === null || learn.problem === null ? null : (
      <p className="ab-learn-cproblem" role="status">
        {learn.problem}
      </p>
    )
  if (docState.status !== "none") {
    const doc = docState.status === "ready" ? docState.doc : null
    const step1Answer: ReactNode = <Blocks blocks={gate.answer} />
    const look = GATE_LOOKS[gate.id]
    const stamp =
      look !== undefined && step.mode === "passed" ? (
        <Suspense fallback={null}>
          <GateStamp tag={gate.id} word={look.stamp} day={gate.passedDay === null ? "" : dayWords(gate.passedDay)} fresh={!openedPassed} />
        </Suspense>
      ) : null
    const column = (
      <div className="ab-learn-gcol">
        {Scene === undefined ? null : (
          <Suspense fallback={null}>
            <Scene state={sceneState} instant={openedPassed} />
          </Suspense>
        )}
        <div className="ab-learn-ghead">
          {look === undefined ? (
            <GateTitleTile gate={gate} title={doc === null ? gate.title : doc.title} enter={enter} />
          ) : (
            <Suspense fallback={null}>
              <GateHero gate={gate} doc={doc} title={doc === null ? gate.title : doc.title} badge={look.badge} />
            </Suspense>
          )}
        </div>
        {doc !== null ? (
          <Suspense fallback={<GateWait text={"Loading the gate\u2026"} retry={null} />}>
            <GateReading doc={doc} revealed={revealed} onToggle={toggleAnswer} step1Answer={step1Answer} />
          </Suspense>
        ) : docState.status === "error" ? (
          <GateWait text="The text of this gate could not be loaded." retry={docState.retry} />
        ) : (
          <GateWait text={"Loading the gate\u2026"} retry={null} />
        )}
        <GateNextTile gate={gate} at={2} />
        <GateFoot step={step} learn={learn} at={6} paper={look !== undefined} stamp={stamp} />
        {problem}
      </div>
    )
    return (
      <div
        ref={pageRef}
        className="ab-learn-page ab-learn-gpage"
        data-card={gate.id}
        data-enter={enter}
        data-gate={gate.status}
        data-read={docState.status}
        data-look={look === undefined ? undefined : "paper"}
      >
        <GateBar gate={gate} backRef={backRef} arrows={look === undefined} />
        {look === undefined ? (
          column
        ) : (
          <div className="ab-learn-gwrap">
            {doc === null ? null : (
              <Suspense fallback={null}>
                <GateRail page={pageRef} step2Title={doc.step2.title} />
              </Suspense>
            )}
            {column}
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="ab-learn-page ab-learn-cardpage" data-card={gate.id} data-enter={enter} data-gate={gate.status}>
      <GateBar gate={gate} backRef={backRef} />
      <div className="ab-learn-cgrid">
        <GateTitleTile gate={gate} title={gate.title} enter={enter} />

        <section
          className="ab-learn-ctile ab-learn-ctask"
          data-spot="glow"
          data-open={revealed ? "true" : "false"}
          data-touched={touched ? "true" : undefined}
          style={place(1)}
          aria-labelledby={`ab-learn-task-${gate.id}`}
        >
          <div className="ab-learn-chead">
            <h2 className="ab-learn-ch2" id={`ab-learn-task-${gate.id}`}>
              {revealed ? "The answer" : "The task"}
            </h2>
          </div>
          <div className="ab-learn-cqa" aria-live="polite">
            <div key={revealed ? "answer" : "task"} className="ab-learn-cswap">
              <Blocks blocks={revealed ? gate.answer : gate.task} />
            </div>
          </div>
          <button type="button" className="ab-learn-cbtn" aria-expanded={revealed} onClick={toggleAnswer}>
            {revealed ? "Back to the task" : "Reveal the answer"}
          </button>
          <SpotGlow />
        </section>

        <GateNextTile gate={gate} at={2} />
      </div>
      <GateFoot step={step} learn={learn} at={6} />
      {problem}
    </div>
  )
}
// The two ways to get the page of a gate ready ahead of time are members of the page, not exports of their own: a file that exports a component AND a function loses fast refresh in development (the lint rule react/only-export-components), and the page is the one thing here that they belong to. LearnScreen calls LearnGatePage.ready(tag) when the curtain starts, and LearnGatePage.prefetch(tag) when a press is near.
LearnGatePage.ready = gateReady
LearnGatePage.prefetch = prefetchGate
// AB:LEARN.CARD-VIEW:END
