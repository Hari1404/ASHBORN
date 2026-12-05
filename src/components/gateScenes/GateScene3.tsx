import { useGateScene } from "@/lib/useGateScene"
import type { SceneBody, SceneState } from "@/lib/sceneRuntime"
import "@fontsource/staatliches/latin-400.css"
import "@fontsource/ibm-plex-sans/latin-400.css"
import "@fontsource/ibm-plex-sans/latin-600.css"
import "@fontsource/ibm-plex-mono/latin-400.css"
import "@fontsource/ibm-plex-mono/latin-500.css"
import "@fontsource/barlow-condensed/latin-500.css"
import "@fontsource/barlow-condensed/latin-600.css"
import "@fontsource/barlow-condensed/latin-700.css"
import "@fontsource/b612-mono/latin-400.css"
import "@fontsource/b612-mono/latin-700.css"
import "@/gateSceneBase.css"
import "@/gateScene3.css"
import "@/gatePaper.css"
import "@/gateTheme3.css"

// AB:LEARN.GATE-SCENE:START
// The scene of the hard gate PYG-3 "Routed": the FARE BOARD of a bus desk, where three clerks and a machine price the same passenger (Packet F3, ported from the target file Python_gates_PYG-1_to_PYG-11.html, the markup of SCN[3] and FX['PYG-3']). Gate 3 is about a chain of rules (base fare, weekend, coupon, never below 0, bags): three clerks apply them in a different order and get three different fares, the machine applies all five in the one right order and gets 13.
// The page hands in the state of its Pass button (closed, ready, hold, done) and the scene draws it: closed and ready show the three clerks' fares flipping in and settling, then start again (3.8 s), hold runs the machine through its 5 rules (0.29 s each), done shows the one fare on every board (`instant` = the gate was already passed when the page opened, so the css draws it with no transition). The scene is decoration (aria-hidden). Every timer goes through the clock of src/lib/sceneRuntime.ts, which stop() clears. The state of a part (a lit lamp, a digit that has just flipped) is a data attribute (data-on, data-f) that the css reads; no class is toggled. Reduced motion sets the digits at once, with no flipping and no loop. Fonts are imported here, so only a page that shows this scene downloads them.
const CLERKS = [15, 11, 12] // what the three clerks get
const MACHINE = [15, 18, 9, 9, 13] // what the machine's fare is after each of its 5 rules
const WHY = ["weekend last", "bags first", "forgot weekend"]

function makeBody(root: HTMLElement): SceneBody {
  const all = <T extends HTMLElement>(sel: string): T[] => Array.from(root.querySelectorAll<T>(sel))
  const fares = all(".ab-gs3-fp")
  const verdict = root.querySelector<HTMLElement>(".ab-gs3-vd")
  const lamps = all(".ab-gs3-sts u")
  const notes = all(".ab-gs3-cw small")
  const say = (el: HTMLElement | null, text: string): void => {
    if (el !== null) el.textContent = text
  }
  // A fare is two digits (a one-digit fare has a space in front).
  const digits = (el: HTMLElement): HTMLElement[] => Array.from(el.querySelectorAll<HTMLElement>("b"))
  const put = (el: HTMLElement, v: number | string): void => {
    const s = String(v).padStart(2)
    digits(el).forEach((b, k) => {
      b.textContent = s[k] ?? ""
    })
  }
  const lit = (n: number): void => lamps.forEach((u, k) => u.toggleAttribute("data-on", k < n))
  return (state, clock, reduce) => {
    // Each digit spins through random numbers (the left one for 3 ticks, the right one for 6), then settles on its value; every tick restarts its css flip.
    const flip = (el: HTMLElement, v: number | string): void => {
      if (reduce) {
        put(el, v)
        return
      }
      const s = String(v).padStart(2)
      digits(el).forEach((b, k) => {
        let i = 0
        const settle = 3 + k * 3
        const spin = (): void => {
          const last = i++ >= settle
          b.textContent = last ? (s[k] ?? "") : String(Math.floor(Math.random() * 10))
          b.toggleAttribute("data-f", false)
          void b.offsetWidth
          b.toggleAttribute("data-f", true)
          if (!last) clock.after(spin, 55)
        }
        spin()
      })
    }
    const idle = (): void => {
      lit(0)
      say(verdict, "3 CLERKS \u00b7 3 FARES")
      fares.forEach((e, k) => {
        const v = CLERKS[k]
        if (k < 3 && v !== undefined) flip(e, v)
        else put(e, "--")
      })
      notes.forEach((e, k) => say(e, k < 3 ? (WHY[k] ?? "") : "waiting"))
      if (!reduce) clock.after(idle, 3800)
    }
    const hold = (): void => {
      lit(0)
      say(verdict, "RUNNING 5 RULES\u2026")
      say(notes[3] ?? null, "one rule at a time")
      MACHINE.forEach((v, k) =>
        clock.after(() => {
          lit(k + 1)
          const machine = fares[3]
          if (machine !== undefined) flip(machine, v)
        }, k * 290),
      )
    }
    const done = (): void => {
      lit(5)
      say(verdict, "ONE FARE \u00b7 13")
      notes.forEach((e, k) => say(e, k < 3 ? "agrees" : "same every time"))
      fares.forEach((e) => flip(e, 13))
    }
    if (state === "done") done()
    else if (state === "hold" && !reduce) hold()
    else idle()
  }
}

export type GateScene3Props = { state: SceneState; instant?: boolean }

export default function GateScene3({ state, instant = false }: GateScene3Props) {
  const rootRef = useGateScene(state, makeBody)
  return (
    <div ref={rootRef} className="ab-gs ab-gs3" data-s={state} data-instant={instant ? "true" : undefined} aria-hidden="true">
      <div className="ab-gs3-dsk">
        <div className="ab-gs3-pax">
          <b>BOARDING PASS</b>
          <div>
            <i>AGE</i>
            <em>40</em>
          </div>
          <div>
            <i>DAY</i>
            <em>SUN</em>
          </div>
          <div>
            <i>COUPON</i>
            <em>HALF</em>
          </div>
          <div>
            <i>BAGS</i>
            <em>3</em>
          </div>
        </div>
        <div className="ab-gs3-bd">
          <div className="ab-gs3-bh">
            <span>{"FARE BOARD \u00b7 ONE PASSENGER"}</span>
            <span className="ab-gs3-vd" />
          </div>
          <div className="ab-gs3-rw">
            <div className="ab-gs3-cw">
              <span>CLERK 1</span>
              <span className="ab-gs3-fp">
                <b />
                <b />
              </span>
              <small />
            </div>
            <div className="ab-gs3-cw">
              <span>CLERK 2</span>
              <span className="ab-gs3-fp">
                <b />
                <b />
              </span>
              <small />
            </div>
            <div className="ab-gs3-cw">
              <span>CLERK 3</span>
              <span className="ab-gs3-fp">
                <b />
                <b />
              </span>
              <small />
            </div>
            <div className="ab-gs3-cw ab-gs3-mc">
              <span>MACHINE</span>
              <span className="ab-gs3-fp">
                <b />
                <b />
              </span>
              <small />
            </div>
          </div>
          <div className="ab-gs3-sts">
            <u data-l="AGE" />
            <u data-l="DAY" />
            <u data-l="COUPON" />
            <u data-l={"\u2265 0"} />
            <u data-l="BAGS" />
          </div>
        </div>
      </div>
      <div className="ab-gs3-rdv">
        <svg viewBox="0 0 960 52">
          <rect y="44" width="960" height="8" fill="var(--ab-gp-ln)" />
          <line className="ab-gs3-dash" x1="0" y1="48" x2="960" y2="48" stroke="var(--ab-gp-mu)" strokeWidth="3" strokeDasharray="30 22" />
          <g className="ab-gs3-bus">
            <g className="ab-gs3-bb">
              <rect x="30" y="8" width="150" height="32" rx="9" fill="var(--ab-gp-ac)" stroke="var(--ab-gp-ink)" strokeWidth="3" />
              <path d="M42 14h20v13H42zM68 14h20v13H68zM94 14h20v13H94zM120 14h20v13h-20z" fill="var(--ab-gp-bg)" />
              <rect x="150" y="14" width="22" height="22" rx="3" fill="var(--ab-gp-bg)" opacity=".8" />
              <circle cx="62" cy="42" r="8" fill="var(--ab-gp-ink)" />
              <circle cx="144" cy="42" r="8" fill="var(--ab-gp-ink)" />
            </g>
          </g>
        </svg>
      </div>
    </div>
  )
}
// AB:LEARN.GATE-SCENE:END
