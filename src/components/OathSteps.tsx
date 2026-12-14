import { useEffect, useRef, useState } from "react"
import { OATH_ORDERS, OATH_PLEDGE_AFTER, OATH_PLEDGE_BEFORE, OATH_PLEDGE_DAYS, OATH_WORDS, resultLine } from "@/lib/oathWords"
import { OATH_TRIGGERS } from "@/lib/oathMaths"
import type { OathFlow } from "@/lib/useOathFlow"
import "../oathSteps.css"

// AB:OATH.STEPS:START
// One step of the pledge or of the break path, drawn inside the Oath panel in place of W, S and F (the title and the stopwatch stay above it). OathPanel.tsx gives it a key that is the step, so every step starts fresh.
// The buttons that go FORWARD (yes, betray yourself, break it anyway, reset the count) stay shut for a short moment and until the message is there: a double tap can never run through the steps. The way back is always open. See CONNECTIONS.md C112.

export const OATH_ARM_MS = 600

type OathStepProps = {
  flow: OathFlow
  // A call to the database can be made (there is a connection).
  online: boolean
  // The counters can be changed (for the two orders that add to F and W).
  canEdit: boolean
  onWash: () => void
  onDrink: () => void
}

const KICKERS = {
  pledge: OATH_WORDS.pledgeKicker,
  first: OATH_WORDS.firstKicker,
  second: OATH_WORDS.secondKicker,
  aggressive: OATH_WORDS.aggressiveKicker,
  restart: OATH_WORDS.restartKicker,
}

export default function OathSteps({ flow, online, canEdit, onWash, onDrink }: OathStepProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [armed, setArmed] = useState(false)
  const [ticked, setTicked] = useState<readonly string[]>([])

  useEffect(() => {
    const box = boxRef.current
    box?.focus({ preventScroll: true })
    // A new step is read from the top.
    if (box?.parentElement) box.parentElement.scrollTop = 0
    const timer = setTimeout(() => setArmed(true), OATH_ARM_MS)
    return () => clearTimeout(timer)
  }, [])

  const step = flow.step
  if (step === "home") return null
  const forward = armed && !flow.busy && (step === "pledge" || flow.shown !== null)

  const tick = (key: string) => {
    if (ticked.includes(key)) return
    setTicked([...ticked, key])
    if (key === "face") onWash()
    if (key === "water") onDrink()
  }

  return (
    <div ref={boxRef} className="ab-oath-flow" data-step={step} tabIndex={-1} role="group" aria-label={KICKERS[step]}>
      <p className="ab-oath-kick">{KICKERS[step]}</p>
      {step === "pledge" ? (
        <p className="ab-oath-msg">
          {OATH_PLEDGE_BEFORE}
          <em className="ab-oath-days">{OATH_PLEDGE_DAYS}</em>
          {OATH_PLEDGE_AFTER}
        </p>
      ) : (
        <div aria-live="polite">
          {flow.shown === null || flow.shown.title === "" ? null : <h3 className="ab-oath-mt">{flow.shown.title}</h3>}
          <p className="ab-oath-msg" data-wait={flow.shown === null ? "true" : undefined}>
            {flow.shown === null ? OATH_WORDS.reading : flow.shown.body}
          </p>
        </div>
      )}
      {step === "aggressive" ? (
        <ul className="ab-oath-od">
          {OATH_ORDERS.map((order) => (
            <li key={order.key}>
              <button className="ab-oath-ck" type="button" aria-pressed={ticked.includes(order.key)} disabled={order.adds !== null && !canEdit} onClick={() => tick(order.key)}>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M4 10.5l4 4 8-9" />
                </svg>
                <span>{order.words}</span>
                {order.adds === null ? null : <small>adds to {order.adds}</small>}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {step === "restart" && flow.result !== null ? (
        <>
          <p className="ab-oath-result">{resultLine(flow.result)}</p>
          {flow.result.runId === null ? null : (
            <div className="ab-oath-trig">
              <p>{OATH_WORDS.triggerAsk}</p>
              <div className="ab-oath-chips" role="group" aria-label={OATH_WORDS.triggerAsk}>
                {OATH_TRIGGERS.map((trigger) => (
                  <button key={trigger.key} className="ab-oath-chip" type="button" aria-pressed={flow.trigger === trigger.key} disabled={flow.busy || !online} onClick={() => flow.pickTrigger(trigger.key)}>
                    {trigger.words}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      ) : null}
      <div className="ab-oath-fb">
        <p className="ab-oath-note" role="status">
          {flow.note}
        </p>
        {step === "pledge" ? (
          <>
            <button className="ab-oath-bn" data-kind="go" type="button" disabled={!forward || !online} onClick={flow.take}>
              {OATH_WORDS.pledgeYes}
            </button>
            <button className="ab-oath-bn" data-kind="quiet" type="button" disabled={flow.busy} onClick={flow.refuse}>
              {OATH_WORDS.pledgeNo}
            </button>
          </>
        ) : null}
        {step === "first" || step === "aggressive" ? (
          <button className="ab-oath-bn" data-kind="go" type="button" disabled={flow.busy} onClick={flow.keep}>
            {OATH_WORDS.keep}
          </button>
        ) : null}
        {step === "first" ? (
          <button className="ab-oath-bn" data-kind="break" type="button" disabled={!forward} onClick={flow.betray}>
            {OATH_WORDS.betray}
          </button>
        ) : null}
        {step === "second" ? (
          <>
            <button className="ab-oath-bn" data-kind="go" type="button" disabled={flow.busy || !online} onClick={flow.goOutside}>
              {OATH_WORDS.outside}
            </button>
            <button className="ab-oath-bn" data-kind="break" type="button" disabled={!forward} onClick={flow.breakAnyway}>
              {OATH_WORDS.anyway}
            </button>
          </>
        ) : null}
        {step === "aggressive" ? (
          <button className="ab-oath-bn" data-kind="break" type="button" disabled={!forward || !online} onClick={flow.resetCount}>
            {OATH_WORDS.reset}
          </button>
        ) : null}
        {step === "restart" ? (
          <button className="ab-oath-bn" data-kind="quiet" type="button" disabled={flow.busy} onClick={flow.done}>
            {flow.result !== null && flow.result.runId !== null && flow.trigger === null ? OATH_WORDS.skip : OATH_WORDS.back}
          </button>
        ) : null}
      </div>
    </div>
  )
}
// AB:OATH.STEPS:END
