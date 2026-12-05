import { useGateScene } from "@/lib/useGateScene"
import type { SceneBody, SceneState } from "@/lib/sceneRuntime"
import "@fontsource/anton/latin-400.css"
import "@fontsource/space-mono/latin-400.css"
import "@fontsource/space-mono/latin-700.css"
import "@fontsource/bungee-shade/latin-400.css"
import "@fontsource/permanent-marker/latin-400.css"
import "@/gateSceneBase.css"
import "@/gateScene4.css"
import "@/gatePaper.css"
import "@/gateTheme4.css"

// AB:LEARN.GATE-SCENE:START
// The scene of the hard gate PYG-4 "Judged": the GUESSING BOOTH, where a binary machine and a lazy machine look for the same secret number between 1 and 100 (Packet F3, ported from the target file Python_gates_PYG-1_to_PYG-11.html, the markup of SCN[4] and FX['PYG-4']). Gate 4 is about proving a promise ("any secret in at most 7 guesses"): binary search halves the range at every guess, the lazy machine counts up one by one, and the histogram of all 100 secrets by the number of guesses that binary search needs shows that none needs more than 7.
// The page hands in the state of its Pass button (closed, ready, hold, done) and the scene draws it: closed and ready replay the hunt for the secret 73 in a loop (6.6 s), hold runs through all 100 secrets fast (25 steps of 58 ms) and fills the histogram, done shows the finished histogram (`instant` = the gate was already passed when the page opened, so the css draws it with no transition). The scene is decoration (aria-hidden). Every timer goes through the clock of src/lib/sceneRuntime.ts, which stop() clears. The 200 cells and the 7 bars are drawn in JSX; the body only changes their data attributes (data-on the range still in play, data-g the guess, data-f the guess that found it, data-secret the secret) and does so for the cells that changed (the target rewrote the class of all 200 cells at every step). Reduced motion shows the one finished frame. Fonts are imported here, so only a page that shows this scene downloads them.
const SECRET = 73 // the number that the two machines look for in the idle loop
const CELLS = Array.from({ length: 100 }, (_, i) => i + 1)
const GUESSES = [1, 2, 3, 4, 5, 6, 7]
const ON = 1 // the bits that say what a cell is
const GUESS = 2
const FOUND = 4
const IS_SECRET = 8
const MARKS: ReadonlyArray<readonly [number, string]> = [
  [ON, "data-on"],
  [GUESS, "data-g"],
  [FOUND, "data-f"],
  [IS_SECRET, "data-secret"],
]
type Step = readonly [number, number, number] // low, high, the guess in the middle

// The guesses that binary search makes for a secret in 1..n: each one halves what is left.
function trace(n: number, secret: number): Step[] {
  const out: Step[] = []
  let lo = 1
  let hi = n
  while (hi >= lo) {
    const mid = (lo + hi) >> 1
    out.push([lo, hi, mid])
    if (mid === secret) break
    if (mid < secret) lo = mid + 1
    else hi = mid - 1
  }
  return out
}
const NEEDS = [0, ...CELLS.map((s) => trace(100, s).length)] // NEEDS[s] = the guesses that binary search needs for the secret s
const FULL = new Array<number>(8).fill(0) // FULL[k] = how many secrets need exactly k guesses
for (const s of CELLS) {
  const k = NEEDS[s] ?? 0
  FULL[k] = (FULL[k] ?? 0) + 1
}
const TALLEST = Math.max(...FULL)
const WORST = Math.max(...NEEDS)

type Strip = { cells: HTMLElement[]; mask: number[] }

function makeBody(root: HTMLElement): SceneBody {
  const strips: Strip[] = Array.from(root.querySelectorAll<HTMLElement>(".ab-gs4-sp")).map((el) => ({
    cells: Array.from(el.querySelectorAll<HTMLElement>("i")),
    mask: [],
  }))
  const words = Array.from(root.querySelectorAll<HTMLElement>(".ab-gs4-ln em"))
  const bars = Array.from(root.querySelectorAll<HTMLElement>(".ab-gs4-br"))
  const say = (k: number, text: string): void => {
    const el = words[k]
    if (el !== undefined) el.textContent = text
  }
  // Marks the cells of one strip: lo..hi still in play, `guess` the guess (found or not), `secret` the secret.
  const paint = (k: number, lo: number, hi: number, guess: number, secret: number, found: boolean): void => {
    const strip = strips[k]
    if (strip === undefined) return
    strip.cells.forEach((cell, j) => {
      const n = j + 1
      let now = 0
      if (n >= lo && n <= hi) now |= ON
      if (n === guess) now |= found ? FOUND : GUESS
      if (n === secret) now |= IS_SECRET
      const was = strip.mask[j] ?? 0
      if (now === was) return
      strip.mask[j] = now
      for (const [bit, name] of MARKS) if ((now & bit) !== (was & bit)) cell.toggleAttribute(name, (now & bit) !== 0)
    })
  }
  // h[k] = how many secrets needed k guesses
  const hist = (h: readonly number[]): void => {
    bars.forEach((bar, j) => {
      const c = h[j + 1] ?? 0
      bar.style.setProperty("--ab-gs4-v", String(c / TALLEST))
      const count = bar.querySelector("s")
      if (count !== null) count.textContent = c > 0 ? String(c) : ""
      bar.toggleAttribute("data-on", c > 0)
    })
  }
  return (state, clock, reduce) => {
    const idle = (): void => {
      hist([0, 0, 0, 0, 0, 0, 0, 0])
      const path = trace(100, SECRET)
      if (reduce) {
        const last = path[path.length - 1] ?? [1, 100, 50]
        paint(0, last[0], last[1], last[2], SECRET, true)
        paint(1, 1, SECRET, SECRET, SECRET, true)
        say(0, `guess ${path.length} \u2713`)
        say(1, `guess ${SECRET} \u2713`)
        return
      }
      paint(0, 1, 100, 0, SECRET, false)
      paint(1, 0, 0, 0, SECRET, false)
      say(0, "")
      say(1, "")
      let a = 0
      let c = 0
      const binary = (): void => {
        const t = path[a++]
        if (t === undefined) return
        paint(0, t[0], t[1], t[2], SECRET, t[2] === SECRET)
        say(0, `guess ${a}${t[2] === SECRET ? " \u2713" : ""}`)
        if (a < path.length) clock.after(binary, 520)
      }
      const lazy = (): void => {
        if (c >= SECRET) return
        c++
        paint(1, 1, c, c, SECRET, c === SECRET)
        say(1, `guess ${c}${c === SECRET ? " \u2713" : ""}`)
        if (c < SECRET) clock.after(lazy, 58)
      }
      binary()
      lazy()
      clock.after(idle, 6600)
    }
    // All 100 secrets, four at each step: the lazy machine's worst count grows with them, binary search never goes over 7.
    const hold = (): void => {
      const h = [0, 0, 0, 0, 0, 0, 0, 0]
      let worst = 0
      let n = 0
      const step = (): void => {
        const z = n * 4 + 4
        for (let s = n * 4 + 1; s <= z; s++) {
          const k = NEEDS[s] ?? 0
          h[k] = (h[k] ?? 0) + 1
          if (k > worst) worst = k
        }
        paint(0, 1, z, z, 0, false)
        paint(1, 1, z, z, 0, false)
        say(0, `worst ${worst}`)
        say(1, `worst ${z}`)
        hist(h)
        if (++n < 25) clock.after(step, 58)
      }
      step()
    }
    const done = (): void => {
      paint(0, 1, 100, 0, 0, false)
      paint(1, 1, 100, 0, 0, false)
      say(0, `worst ${WORST}`)
      say(1, "worst 100")
      hist(FULL)
    }
    if (state === "done") done()
    else if (state === "hold" && !reduce) hold()
    else idle()
  }
}

export type GateScene4Props = { state: SceneState; instant?: boolean }

export default function GateScene4({ state, instant = false }: GateScene4Props) {
  const rootRef = useGateScene(state, makeBody)
  return (
    <div ref={rootRef} className="ab-gs ab-gs4" data-s={state} data-instant={instant ? "true" : undefined} aria-hidden="true">
      <div className="ab-gs4-sgn">
        <b>GUESSING BOOTH</b>
        <i>{"\u201cOur machine finds any secret in at most 7 guesses.\u201d"}</i>
      </div>
      <div className="ab-gs4-g">
        <div>
          <div className="ab-gs4-ln">
            <span>BINARY</span>
            <div className="ab-gs4-sp">
              {CELLS.map((n) => (
                <i key={n} />
              ))}
            </div>
            <em />
          </div>
          <div className="ab-gs4-ln">
            <span>LAZY</span>
            <div className="ab-gs4-sp">
              {CELLS.map((n) => (
                <i key={n} />
              ))}
            </div>
            <em />
          </div>
          <div className="ab-gs4-vr">
            <b>BINARY: PROMISE KEPT</b>
            <b>LAZY: PROMISE BROKEN</b>
          </div>
        </div>
        <div className="ab-gs4-hg">
          <div className="ab-gs4-bars">
            {GUESSES.map((k) => (
              <div key={k} className="ab-gs4-br">
                <s />
                <u />
                <i>{k}</i>
              </div>
            ))}
          </div>
          <small>SECRETS BY GUESS COUNT, n = 100</small>
        </div>
      </div>
    </div>
  )
}
// AB:LEARN.GATE-SCENE:END
