import type { CSSProperties } from "react"
import { useGateScene } from "@/lib/useGateScene"
import type { SceneBody, SceneState } from "@/lib/sceneRuntime"
import "@fontsource/special-elite/latin-400.css"
import "@fontsource/public-sans/latin-400.css"
import "@fontsource/public-sans/latin-600.css"
import "@fontsource/courier-prime/latin-400.css"
import "@fontsource/courier-prime/latin-700.css"
import "@fontsource/reenie-beanie/latin-400.css"
import "@fontsource/caveat/latin-500.css"
import "@fontsource/caveat/latin-700.css"
import "@/gateSceneBase.css"
import "@/gateScene2.css"
import "@/gatePaper.css"
import "@/gateTheme2.css"

// AB:LEARN.GATE-SCENE:START
// The scene of the hard gate PYG-2 "Cleaned": the REGISTRATION DESK, where a form typed by hand (stray spaces, wrong capitals) is turned into four lines of one printed record, ending in a badge (Packet F3, ported from the target file Python_gates_PYG-1_to_PYG-11.html, FX['PYG-2'], which builds the whole scene itself: the markup of SCN[2] in the target is an old drawing that FX replaces). Gate 2 is about cleaning and formatting text: the name as "Lovelace, Ada", the code as "A.L.", the fee line as columns of exact widths (18 left, 5 right, 4 right, 13 right), and a line that must be exactly 40 characters wide.
// The page hands in the state of its Pass button (closed, ready, hold, done) and the scene draws it: closed and ready type the four lines one after the other (55 ms a character when closed, 38 when ready), ring the bell after each, and start again after 4.2 s; hold types them at 9 ms with no loop; done shows the four finished lines (`instant` = the gate was already passed when the page opened, so the css draws it with no transition). The scene is decoration (aria-hidden). Every timer goes through the clock of src/lib/sceneRuntime.ts, which stop() clears. The desk, the form and the empty lines are JSX; the typing is done here (a span for the text and a cursor that goes when the line is complete). The state of the desk is a data attribute that the css reads (data-gb after the fee line, data-gn after the width line, data-gok when it is all finished, data-ring on the bell for each ding, which is restarted by taking it off, reading the layout and putting it back); no class is toggled. Reduced motion shows the four finished lines. Fonts are imported here, so only a page that shows this scene downloads them.
const FORM = "  aDA   loVELACE ; ind ;  3 ; 1234567 " // what was typed by hand: the name, the code, the number of years, the fee
type Mark = "plain" | "space" | "bad"
// The form character by character: a space is a stray space, a letter that breaks the rule of its field (the name: a capital at the start of a word and lower case after it; the code: all capitals) is marked.
const RAW: ReadonlyArray<readonly [string, Mark]> = (() => {
  const out: Array<readonly [string, Mark]> = []
  let field = 0
  let start = true
  for (const c of FORM) {
    if (c === ";") {
      field++
      out.push([c, "plain"])
      start = true
    } else if (c === " ") {
      out.push([c, "space"])
      start = true
    } else {
      const bad = field === 0 ? c !== (start ? c.toUpperCase() : c.toLowerCase()) : field === 1 ? c !== c.toUpperCase() : false
      out.push([c, bad ? "bad" : "plain"])
      start = false
    }
  }
  return out
})()
const BANDS = ["18 left", "5 right", "4 right", "13 right"] // the widths of the columns of the fee line
// The four lines of the record; the third is 40 characters wide (18 left, then 5, 4 and 13 right).
const LINES = ["Lovelace, Ada", "A.L.", "Lovelace, Ada".padEnd(18) + "IND".padStart(5) + "3".padStart(4) + "12,345.67".padStart(13), "40"]

function makeBody(root: HTMLElement): SceneBody {
  const desk = root.querySelector<HTMLElement>(".ab-gs2-dk")
  const lines = Array.from(root.querySelectorAll<HTMLElement>(".ab-gs2-ln"))
  const bell = root.querySelector<SVGElement>(".ab-gs2-bell")
  const ding = (): void => {
    if (bell === null) return
    bell.toggleAttribute("data-ring", false)
    void bell.getBoundingClientRect()
    bell.toggleAttribute("data-ring", true)
  }
  const reset = (): void => {
    desk?.toggleAttribute("data-gb", false)
    desk?.toggleAttribute("data-gn", false)
    desk?.toggleAttribute("data-gok", false)
  }
  return (state, clock, reduce) => {
    // The 40-wide line is marked (c40) so that the css can show its width.
    const text = (i: number, t: string): HTMLElement => {
      const span = document.createElement("span")
      if (i === 3) span.className = "ab-gs2-c40"
      span.textContent = t
      return span
    }
    // Types line i, one character every `ms`; when it is complete the cursor goes, the bell rings, and `next` follows after 8 characters' time.
    const type = (i: number, ms: number, next: () => void): void => {
      const line = lines[i]
      const full = LINES[i] ?? ""
      if (line === undefined) return
      const span = text(i, "")
      const cursor = document.createElement("i")
      cursor.className = "ab-gs2-cr"
      line.replaceChildren(span, cursor)
      let j = 0
      const tick = (): void => {
        span.textContent = full.slice(0, ++j)
        if (j < full.length) {
          clock.after(tick, ms)
          return
        }
        cursor.remove()
        if (i === 2) desk?.toggleAttribute("data-gb", true)
        if (i === 3) desk?.toggleAttribute("data-gn", true)
        ding()
        clock.after(next, ms * 8)
      }
      tick()
    }
    const run = (ms: number, loop: boolean): void => {
      reset()
      lines.forEach((l) => l.replaceChildren())
      let i = 0
      const next = (): void => {
        if (i > 3) {
          if (loop) clock.after(() => run(ms, loop), 4200)
          return
        }
        type(i++, ms, next)
      }
      next()
    }
    const finish = (): void => {
      LINES.forEach((t, i) => lines[i]?.replaceChildren(i === 3 ? text(i, t) : t))
      desk?.toggleAttribute("data-gb", true)
      desk?.toggleAttribute("data-gn", true)
      desk?.toggleAttribute("data-gok", true)
    }
    if (reduce || state === "done") finish()
    else if (state === "hold") run(9, false)
    else run(state === "ready" ? 38 : 55, true)
  }
}

export type GateScene2Props = { state: SceneState; instant?: boolean }

export default function GateScene2({ state, instant = false }: GateScene2Props) {
  const rootRef = useGateScene(state, makeBody)
  return (
    <div ref={rootRef} className="ab-gs ab-gs2" data-s={state} data-instant={instant ? "true" : undefined} aria-hidden="true">
      <div className="ab-gs2-dk">
        <div className="ab-gs2-slip">
          <b>Form 7, typed by hand</b>
          <p className="ab-gs2-raw">{RAW.map(([c, mark], i) => (mark === "space" ? <s key={i}> </s> : mark === "bad" ? <u key={i}>{c}</u> : c))}</p>
          <em>stray spaces, wrong capitals</em>
        </div>
        <div className="ab-gs2-pp">
          <div className="ab-gs2-hd">
            <span>REGISTRATION DESK, ROLL 200</span>
            <svg className="ab-gs2-bell" viewBox="0 0 24 24">
              <path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM9.5 19a2.5 2.5 0 0 0 5 0z" fill="currentColor" />
            </svg>
          </div>
          <div className="ab-gs2-ln" data-n="1" />
          <div className="ab-gs2-ln" data-n="2" />
          <div className="ab-gs2-ln" data-n="3" />
          <div className="ab-gs2-bands">
            {BANDS.map((t, k) => (
              <i key={t} style={{ "--ab-gs2-k": k } as CSSProperties}>
                {t}
              </i>
            ))}
          </div>
          <div className="ab-gs2-ln" data-n="4" />
          <div className="ab-gs2-stm">REGISTERED</div>
          <div className="ab-gs2-bdg">
            <b>HELLO</b>
            {"my name is"}
            <strong>Lovelace, Ada</strong>
          </div>
        </div>
      </div>
    </div>
  )
}
// AB:LEARN.GATE-SCENE:END
