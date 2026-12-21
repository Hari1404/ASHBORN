import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import OathBath from "@/components/OathBath"
import OathLevels from "@/components/OathLevels"
import OathSteps from "@/components/OathSteps"
import { LITE_LEVEL } from "@/lib/lite"
import { FACE_MAX, SLEEP_MAX_HALF_HOURS, WATER_STEPS_PER_BOTTLE, bathHoldMs, bottleLevel, tapBottle, waterLabel } from "@/lib/oathMaths"
import { bottleDelays, bottleFillY, bottleName, iconTip, sleepBarPercent, sleepDayWords, sleepShown, statusLine, stopwatchText, stopwatchWidthEm } from "@/lib/oathView"
import { countdownText, OATH_WORDS, outsideHour } from "@/lib/oathWords"
import { useOath } from "@/lib/useOath"
import { useOathFlow } from "@/lib/useOathFlow"
import "../oath.css"

// AB:OATH.PANEL:START
// The Oath inside the Pro Timer (TimerScreen.tsx shows it, see CONNECTIONS.md C111). Two things, both children of the timer screen (.ab-timer):
// 1. The icon at the top LEFT (the menu button of the app is top right). A ring and a flame. On hover or focus the ring draws itself and the flame flickers; while an oath is kept the flame is lit and breathes (transform and opacity only).
// 2. The panel: a plain dark layer over the whole screen (no blur, like the stop alert, see CONNECTIONS.md C43) that grows out of the icon as a circle (a fade on lite level 2, nothing with reduced motion). It holds, from the top: the title and the time kept,
//    the stopwatch, the oath text, W (water: three bottles of 800 ml, four levels of 200 ml each), S (sleep in half hours, of YESTERDAY: the line under Sleep says which day), F (face washes, 0 to 30; its label is held to mark the day as bathed: OathBath.tsx, CONNECTIONS.md C116), Start the oath and Break my oath.
// A small button above the rows ("Habit levels") opens the sheet of the numbers behind the levels and the bath hold (OathLevels.tsx, CONNECTIONS.md C117) in place of the home view; the panel only keeps whether it is open and shuts it again when the panel closes.
// The phase of the panel is kept by the screen (closed, opening, open, closing) so that the screen can make the timer behind it inert and hide it while the panel is open (see CONNECTIONS.md C111).
// Start the oath opens the pledge and Break my oath opens the break path (useOathFlow.ts, Packet OATH2C): a step (OathSteps.tsx) then stands where W, S and F stand, under the title and the stopwatch. Both buttons are shut until the first reading and while there is no connection.
// While one hour outside is counting, the home view shows how much is left, and for three hours after it says that the urge was got through (oathWords.ts, outsideHour).
// The numbers come from oathMaths.ts and oathView.ts, the live state from useOath.ts; the panel decides nothing itself. A button of S or F is shut at the end of its counter (S 0 to 14 hours, F 0 to 30: F never goes above FACE_MAX, which the database would refuse).

export type OathPhase = "closed" | "opening" | "open" | "closing"

type OathPanelProps = {
  phase: OathPhase
  onPhase: (phase: OathPhase) => void
  // The stop alert is open: the icon takes no tap.
  blocked?: boolean
}

export const GROW_MS = 680
export const SHRINK_MS = 480
export const FADE_IN_MS = 200
export const FADE_OUT_MS = 160
const BOTTLE_PATH = "M9 2h6v4l3.2 4.5V40a3 3 0 0 1-3 3H8.8a3 3 0 0 1-3-3V10.5L9 6z"
const BOTTLES = [1, 2, 3]

type Motion = "grow" | "fade" | "none"

function motionKind(overlay: HTMLElement): Motion {
  if (typeof overlay.animate !== "function") return "none"
  if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "none"
  return LITE_LEVEL >= 2 ? "fade" : "grow"
}

export default function OathPanel({ phase, onPhase, blocked = false }: OathPanelProps) {
  const oath = useOath(phase !== "closed")
  const flow = useOathFlow(oath, phase !== "closed")
  const iconRef = useRef<HTMLButtonElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const phaseRef = useRef(onPhase)
  const lastPhase = useRef<OathPhase>(phase)
  const lastStep = useRef(flow.step)
  const [delays, setDelays] = useState<number[]>([0, 0, 0])
  const [rolls, setRolls] = useState<{ s: "up" | "down"; f: "up" | "down" }>({ s: "up", f: "up" })
  const [levelsOpen, setLevelsOpen] = useState(false)
  const levelsRef = useRef<HTMLButtonElement>(null)
  const lastLevels = useRef(false)

  // The sheet is shut again when the panel is: the next time the panel opens it starts at the counters. The state is settled while drawing (React's way to follow a prop).
  const [seenPhase, setSeenPhase] = useState(phase)
  if (seenPhase !== phase) {
    setSeenPhase(phase)
    if (phase === "closed") setLevelsOpen(false)
  }

  useLayoutEffect(() => {
    phaseRef.current = onPhase
  })

  // The grow out of the icon (and the shrink back into it). The circle starts and ends on the middle of the icon.
  useLayoutEffect(() => {
    if (phase !== "opening" && phase !== "closing") return
    const overlay = overlayRef.current
    const icon = iconRef.current
    const finish = () => phaseRef.current(phase === "opening" ? "open" : "closed")
    const kind = overlay === null ? "none" : motionKind(overlay)
    if (overlay === null || icon === null || kind === "none") {
      finish()
      return
    }
    let frames: Keyframe[]
    let options: KeyframeAnimationOptions
    if (kind === "fade") {
      frames = phase === "opening" ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }]
      options = { duration: phase === "opening" ? FADE_IN_MS : FADE_OUT_MS, easing: "ease", fill: phase === "closing" ? "forwards" : "none" }
    } else {
      const box = overlay.getBoundingClientRect()
      const at = icon.getBoundingClientRect()
      const x = at.left + at.width / 2 - box.left
      const y = at.top + at.height / 2 - box.top
      const radius = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) + 24
      const small = "circle(18px at " + x + "px " + y + "px)"
      const big = "circle(" + radius + "px at " + x + "px " + y + "px)"
      frames = phase === "opening" ? [{ clipPath: small }, { clipPath: big }] : [{ clipPath: big }, { clipPath: small }]
      options =
        phase === "opening"
          ? { duration: GROW_MS, easing: "cubic-bezier(.7,0,.15,1)" }
          : { duration: SHRINK_MS, easing: "cubic-bezier(.6,0,.3,1)", fill: "forwards" }
    }
    const animation = overlay.animate(frames, options)
    animation.onfinish = finish
    return () => animation.cancel()
  }, [phase])

  // Focus goes to the close button when the panel opens (the button sits exactly where the icon was) and back to the icon when it has closed.
  useEffect(() => {
    if (phase === "opening") closeRef.current?.focus({ preventScroll: true })
    if (phase === "closed" && lastPhase.current === "closing") iconRef.current?.focus({ preventScroll: true })
    lastPhase.current = phase
  }, [phase])

  // Coming back from a step, the button that had the focus is gone: the focus goes to the close button.
  useEffect(() => {
    if (flow.step === "home" && lastStep.current !== "home" && (phase === "opening" || phase === "open")) closeRef.current?.focus({ preventScroll: true })
    lastStep.current = flow.step
  }, [flow.step, phase])

  // Back from the sheet, the button that opened it is back too: the focus goes to it.
  useEffect(() => {
    if (!levelsOpen && lastLevels.current) levelsRef.current?.focus({ preventScroll: true })
    lastLevels.current = levelsOpen
  }, [levelsOpen])

  useEffect(() => {
    if (phase !== "opening" && phase !== "open") return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") phaseRef.current("closing")
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [phase])

  const water = oath.counters === null ? 0 : oath.counters.water
  const sleep = oath.counters === null ? null : oath.counters.sleepHalfHours
  const face = oath.counters === null ? 0 : oath.counters.face
  const bathed = oath.counters === null ? false : oath.counters.bathed
  const holdMs = bathHoldMs(oath.settings.bathHoldSeconds)
  const edit = oath.canEdit
  const status = oath.loaded ? statusLine(oath.running, oath.seconds, oath.bestSeconds) : oath.link === "loading" ? "Reading…" : "Not read"
  const online = oath.link === "online"
  const note = oath.link === "offline" || oath.link === "problem" ? oath.problem : flow.line
  const outside = oath.running && oath.serverNowMs !== null ? outsideHour(oath.outsideUntilMs, oath.serverNowMs) : null
  const clock = stopwatchText(oath.seconds)
  const digits = [...clock]

  const tapBottleAt = (bottle: number) => {
    setDelays(bottleDelays(water, tapBottle(water, bottle)))
    oath.tapWater(bottle)
  }
  const moveSleep = (direction: 1 | -1) => {
    setRolls((old) => ({ ...old, s: direction === 1 ? "up" : "down" }))
    oath.moveSleep(direction)
  }
  const moveFace = (direction: 1 | -1) => {
    setRolls((old) => ({ ...old, f: direction === 1 ? "up" : "down" }))
    oath.moveFace(direction)
  }

  return (
    <>
      <button
        ref={iconRef}
        className="ab-oath-icon"
        type="button"
        data-on={oath.running ? "true" : undefined}
        data-tip={iconTip(oath.running, oath.seconds)}
        aria-label="Open The Oath"
        aria-haspopup="dialog"
        aria-expanded={phase !== "closed"}
        inert={blocked}
        onClick={() => {
          if (phase === "closed") onPhase("opening")
        }}
      >
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <circle className="ab-oath-rg" cx="16" cy="16" r="13" />
          <circle className="ab-oath-rd" cx="16" cy="16" r="13" pathLength="100" />
          <path className="ab-oath-fl" d="M16 6.5c1 3.6 5.2 5.4 5.2 10.2a5.2 5.2 0 0 1-10.4 0c0-2.5 1.1-3.9 2.2-5.1.4 1.5 1.1 2 2 2-.2-2.8.1-4.8 1-7.1z" />
        </svg>
      </button>
      {phase === "closed" ? null : (
        <div ref={overlayRef} className="ab-oath" data-taken={oath.running ? "true" : undefined} role="dialog" aria-modal="true" aria-label="The Oath">
          <svg className="ab-oath-defs" width="0" height="0" aria-hidden="true">
            <defs>
              <clipPath id="ab-oath-clip">
                <path d={BOTTLE_PATH} />
              </clipPath>
            </defs>
          </svg>
          <button ref={closeRef} className="ab-oath-x" type="button" aria-label="Close The Oath" onClick={() => onPhase("closing")}>
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <path d="M9 9l14 14M23 9L9 23" />
            </svg>
          </button>
          <div className="ab-oath-in">
            <header className="ab-oath-head">
              <h2 className="ab-oath-title">The Oath</h2>
              <p className="ab-oath-status">{status}</p>
            </header>
            <div className="ab-oath-sw" role="timer" aria-label="Time kept" style={{ "--ab-oath-sw-em": stopwatchWidthEm(clock) } as CSSProperties}>
              {digits.map((digit, index) => (
                // The key counts from the right, so that when the days grow a digit longer the seconds, minutes and hours keep their own boxes.
                <span key={digits.length - index + digit} className="ab-oath-dg" data-colon={digit === ":" ? "true" : undefined}>
                  {digit}
                </span>
              ))}
            </div>
            {flow.step === "home" && levelsOpen ? (
              <OathLevels settings={oath.settings} saved={oath.settingsSaved} online={online} onSave={oath.saveSettings} onReset={oath.resetSettings} onBack={() => setLevelsOpen(false)} />
            ) : flow.step === "home" ? (
              <div className="ab-oath-home" data-back={flow.returned ? "true" : undefined}>
                {outside === null || outside.kind === "none" ? null : (
                  <p className="ab-oath-out">{outside.kind === "running" ? "Outside hour: " + countdownText(outside.left) + " left" : OATH_WORDS.outsideDone}</p>
                )}
                <p className="ab-oath-note" role="status">
                  {note}
                </p>
                {oath.link === "problem" ? (
                  <button className="ab-oath-retry" type="button" onClick={oath.reload}>
                    Try again
                  </button>
                ) : null}
                <p className="ab-oath-text">I take this oath for my own wellbeing. I will not go back to who I was.</p>
                <div className="ab-oath-lvbar">
                  <button ref={levelsRef} className="ab-oath-lvbtn" type="button" onClick={() => setLevelsOpen(true)}>
                    Habit levels
                  </button>
                </div>
                <div>
                  <div className="ab-oath-row">
                    <span className="ab-oath-letter">W</span>
                    <div>
                      <div className="ab-oath-rn">Water</div>
                      <div className="ab-oath-rs">{waterLabel(water)}</div>
                    </div>
                    <div className="ab-oath-bts" role="group" aria-label="Water, three bottles of 800 ml">
                      {BOTTLES.map((bottle) => {
                        const level = bottleLevel(water, bottle)
                        return (
                          <button
                            key={bottle}
                            className="ab-oath-bt"
                            type="button"
                            disabled={!edit}
                            data-full={level === WATER_STEPS_PER_BOTTLE ? "true" : undefined}
                            aria-label={bottleName(water, bottle)}
                            style={{ "--ab-oath-delay": delays[bottle - 1] + "ms" } as CSSProperties}
                            onClick={() => tapBottleAt(bottle)}
                          >
                            <svg viewBox="0 0 24 45" aria-hidden="true">
                              <g clipPath="url(#ab-oath-clip)">
                                <rect className="ab-oath-wf" x="-2" y="10" width="28" height="40" style={{ transform: "translateY(" + bottleFillY(level) + "px)" }} />
                              </g>
                              <path className="ab-oath-bo" d={BOTTLE_PATH} />
                            </svg>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <div className="ab-oath-row">
                    <span className="ab-oath-letter">S</span>
                    <div>
                      <div className="ab-oath-rn">Sleep</div>
                      <div className="ab-oath-rs">{sleepDayWords(oath.sleepDay)}</div>
                      <span className="ab-oath-bar">
                        <b className="ab-oath-barfill" style={{ width: sleepBarPercent(sleep) + "%" }} />
                      </span>
                    </div>
                    <div className="ab-oath-stp">
                      <button type="button" aria-label="Less sleep" disabled={!edit || sleep === 0} onClick={() => moveSleep(-1)}>
                        −
                      </button>
                      <span key={sleepShown(sleep)} className="ab-oath-v" data-dir={rolls.s}>
                        {sleepShown(sleep)}
                      </span>
                      <button type="button" aria-label="More sleep" disabled={!edit || (sleep !== null && sleep >= SLEEP_MAX_HALF_HOURS)} onClick={() => moveSleep(1)}>
                        +
                      </button>
                    </div>
                  </div>
                  <div className="ab-oath-row">
                    <OathBath bathed={bathed} holdMs={holdMs} shut={!edit} onChange={oath.setBathed} />
                    <div className="ab-oath-stp">
                      <button type="button" aria-label="One less" disabled={!edit || face <= 0} onClick={() => moveFace(-1)}>
                        −
                      </button>
                      <span key={face} className="ab-oath-v" data-dir={rolls.f}>
                        {face}
                      </span>
                      <button type="button" aria-label="One more" disabled={!edit || face >= FACE_MAX} onClick={() => moveFace(1)}>
                        +
                      </button>
                    </div>
                  </div>
                </div>
                <div className="ab-oath-cta">
                  <button className="ab-oath-bn" data-kind="start" type="button" disabled={oath.running || !oath.loaded || !online} onClick={flow.askPledge}>
                    <span>{oath.running ? "Oath running" : "Start the oath"}</span>
                  </button>
                  <p className="ab-oath-hint">{oath.running ? "The clock never stops while the oath is kept." : "You confirm a pledge first. Nothing starts until you say yes."}</p>
                  <button className="ab-oath-bn" data-kind="break" type="button" disabled={!oath.running || !online} onClick={flow.askBreak}>
                    Break my oath
                  </button>
                </div>
              </div>
            ) : (
              <OathSteps key={flow.step} flow={flow} online={online} canEdit={oath.canEdit} onWash={() => oath.moveFace(1)} onDrink={oath.drinkWater} />
            )}
          </div>
        </div>
      )}
    </>
  )
}
// AB:OATH.PANEL:END
