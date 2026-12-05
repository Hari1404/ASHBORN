import { useGateScene } from "@/lib/useGateScene"
import type { SceneBody, SceneState } from "@/lib/sceneRuntime"
import "@fontsource/fraunces/latin-500.css"
import "@fontsource/fraunces/latin-900.css"
import "@fontsource/fraunces/latin-400-italic.css"
import "@fontsource/karla/latin-400.css"
import "@fontsource/karla/latin-600.css"
import "@fontsource/dm-mono/latin-400.css"
import "@fontsource/dm-mono/latin-500.css"
import "@/gateSceneBase.css"
import "@/gateScene5.css"
import "@/gatePaper.css"
import "@/gateTheme5.css"

// AB:LEARN.GATE-SCENE:START
// The scene of the hard gate PYG-5 "Dated": a hall of calendar cards, the checklist of the five functions that print one month, and a tally of cards and days (Packet F3, ported from the target file Python_gates_PYG-1_to_PYG-11.html, the markup of SCN[5] and FX['PYG-5']). Gate 5 is about printing a month as a card of 8 rows by 20 characters (160): the weekday of the 1st and the week's first day decide how many blanks come before day 1, and the card is drawn again for each week start (Tue, Thu, Fri).
// The page hands in the state of its Pass button (closed, ready, hold, done) and the scene draws it: closed and ready draw the card for March 2028 with a new week start each time and light the five functions one by one (4.4 s loop), hold draws the card dimmed, lights the five functions at 0.29 s and counts the tally up to 4 cards and 117 days, done shows the finished card and tally (`instant` = the gate was already passed when the page opened, so the css draws it with no transition). The scene is decoration (aria-hidden). Every timer goes through the clock of src/lib/sceneRuntime.ts, which stop() clears. The state of a part (a lit function, the dimmed card) is a data attribute (data-on, data-dim) that the css reads; no class is toggled. The cells of the card are made here at each drawing (as the target did), so that the day cells play their css deal-in again. Reduced motion draws one card with all five functions lit. Fonts are imported here, so only a page that shows this scene downloads them.
const YEAR = 2028
const MONTH = 3
const STARTS = [1, 3, 4] // the weekday a week starts on (0 = Mo): Tu, Th, Fr
const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec"
const DAYS = "MoTuWeThFrSaSu"
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const TALLY: ReadonlyArray<readonly [number, number]> = [
  [1, 30],
  [2, 60],
  [3, 89],
  [4, 117],
]

const isLeap = (y: number): boolean => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)
const daysIn = (y: number, m: number): number => (m === 2 ? (isLeap(y) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31)
// The weekday of a date (0 = Monday); 1 Jan 2000 was a Saturday.
const weekday = (y: number, m: number, d: number): number => {
  let n = 0
  for (let i = 2000; i < y; i++) n += isLeap(i) ? 366 : 365
  for (let i = 1; i < m; i++) n += daysIn(y, i)
  return (5 + n + d - 1) % 7
}
const FIRST = weekday(YEAR, MONTH, 1) // the weekday of the 1st
const LENGTH = daysIn(YEAR, MONTH)

function makeBody(root: HTMLElement): SceneBody {
  const all = <T extends HTMLElement>(sel: string): T[] => Array.from(root.querySelectorAll<T>(sel))
  const rows = all(".ab-gs5-ch div")
  const checks = all(".ab-gs5-ch i")
  const grid = root.querySelector<HTMLElement>(".ab-gs5-gr")
  const title = root.querySelector<HTMLElement>(".ab-gs5-tt span")
  const caption = root.querySelector<HTMLElement>(".ab-gs5-cap")
  const tally = all(".ab-gs5-tl b")
  let q = 0 // which week start the next idle card uses
  const lit = (n: number): void => rows.forEach((e, k) => e.toggleAttribute("data-on", k < n))
  const say = (el: HTMLElement | undefined | null, text: string | number): void => {
    if (el !== undefined && el !== null) el.textContent = String(text)
  }
  const count = (cards: number, days: number): void => {
    say(tally[0], cards)
    say(tally[1], days)
  }
  // Draws the card of the month for a week that starts on weekday `ws`: 7 weekday names, then 42 cells (the blanks before the 1st, the days, the blanks after).
  const card = (ws: number): void => {
    if (grid === null) return
    const off = (((FIRST - ws) % 7) + 7) % 7
    say(title, `${MONTHS.slice(3 * MONTH - 3, 3 * MONTH)} ${YEAR}`)
    const cells: HTMLElement[] = []
    for (let i = 0; i < 7; i++) {
      const j = (ws + i) % 7
      const b = document.createElement("b")
      b.className = "ab-gs5-h"
      b.textContent = DAYS.slice(2 * j, 2 * j + 2)
      cells.push(b)
    }
    for (let i = 0; i < 42; i++) {
      const d = i - off + 1
      const b = document.createElement("b")
      if (d >= 1 && d <= LENGTH) {
        if (d === 1) b.className = "ab-gs5-d ab-gs5-x"
        else b.className = "ab-gs5-d"
        b.style.setProperty("--ab-gs5-k", String(i))
        b.textContent = String(d)
      } else {
        if (i < off) b.className = "ab-gs5-o"
        b.textContent = "\u00a0"
      }
      cells.push(b)
    }
    grid.replaceChildren(...cells)
    say(caption, `weekday(1st) = ${FIRST} \u00b7 week_start = ${ws} \u2192 (${FIRST} \u2212 ${ws}) % 7 = ${off} blank${off === 1 ? "" : "s"}`)
    say(checks[0], isLeap(YEAR) ? "True" : "False")
    say(checks[1], LENGTH)
    say(checks[2], `${DAY_NAMES[FIRST] ?? ""} ${FIRST}`)
    say(checks[3], "160")
    say(checks[4], "8\u00d720")
  }
  const dim = (on: boolean): void => {
    if (grid !== null) grid.toggleAttribute("data-dim", on)
  }
  return (state, clock, reduce) => {
    const idle = (): void => {
      const ws = STARTS[q++ % 3] ?? 1
      dim(false)
      count(0, 0)
      card(ws)
      lit(0)
      if (reduce) {
        lit(5)
        return
      }
      for (let k = 0; k < 5; k++) clock.after(() => lit(k + 1), 300 + k * 320)
      clock.after(idle, 4400)
    }
    const hold = (): void => {
      const ws = STARTS[1] ?? 3
      lit(0)
      card(ws)
      dim(true)
      for (let k = 0; k < 5; k++)
        clock.after(() => {
          lit(k + 1)
          if (k === 3) {
            dim(false)
            card(ws)
          }
        }, k * 290)
      TALLY.forEach(([cards, days], j) => clock.after(() => count(cards, days), 900 + j * 150))
    }
    // The finished card is the one that hold ends on (so a gate that is already passed when the page opens shows it too).
    const done = (): void => {
      lit(5)
      dim(false)
      card(STARTS[1] ?? 3)
      count(4, 117)
    }
    if (state === "done") done()
    else if (state === "hold" && !reduce) hold()
    else idle()
  }
}

export type GateScene5Props = { state: SceneState; instant?: boolean }

export default function GateScene5({ state, instant = false }: GateScene5Props) {
  const rootRef = useGateScene(state, makeBody)
  return (
    <div ref={rootRef} className="ab-gs ab-gs5" data-s={state} data-instant={instant ? "true" : undefined} aria-hidden="true">
      <div className="ab-gs5-w">
        <div className="ab-gs5-ch">
          <div>
            <span>is_leap</span>
            <i />
          </div>
          <div>
            <span>days_in_month</span>
            <i />
          </div>
          <div>
            <span>weekday</span>
            <i />
          </div>
          <div>
            <span>month_block</span>
            <i />
          </div>
          <div>
            <span>show</span>
            <i />
          </div>
        </div>
        <div className="ab-gs5-cal">
          <div className="ab-gs5-tt">
            <span />
            <em>{"160 CHARS \u00b7 8 ROWS \u00d7 20"}</em>
          </div>
          <div className="ab-gs5-gr" />
          <div className="ab-gs5-cap" />
        </div>
        <div className="ab-gs5-tl">
          <div>
            <span>CARDS</span>
            <b>0</b>
          </div>
          <div>
            <span>DAYS</span>
            <b>0</b>
          </div>
          <p className="ab-gs5-ok">
            {"HALL CARD"}
            <br />
            {"PRINTED"}
          </p>
        </div>
      </div>
    </div>
  )
}
// AB:LEARN.GATE-SCENE:END
