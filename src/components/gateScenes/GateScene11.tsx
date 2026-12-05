import { useGateScene } from "@/lib/useGateScene"
import type { SceneBody, SceneState } from "@/lib/sceneRuntime"
import "@fontsource/outfit/latin-400.css"
import "@fontsource/outfit/latin-600.css"
import "@fontsource/space-mono/latin-400.css"
import "@fontsource/space-mono/latin-700.css"
import "@/gateSceneBase.css"
import "@/gateScene11.css"
import "@/gatePaper.css"
import "@/gateTheme11.css"

// AB:LEARN.GATE-SCENE:START
// The scene of the hard gate PYG-11 "Simulated": the SIMULATION BENCH, a square of random points, three gauges and a check that the same seed gives the same number (Packet F3, ported from the target file Python_gates_PYG-1_to_PYG-11.html, the markup of SCN[11] and FX['PYG-11']). Gate 11 is about simulation: 3200 random trials estimate pi (the points that fall inside the quarter circle), the volume of a ball (the points inside the unit ball) and the birthday problem (23 people, is there a shared birthday?), each gauge shows its estimate against the exact value, and two runs with the same seed (7) give the same answer to the last digit.
// The page hands in the state of its Pass button (closed, ready, hold, done) and the scene draws it: closed and ready run the 3200 trials in 80 steps of 40 ms, then show the same-seed check, then start again (6.5 s), hold runs them in 50 steps of 10 ms and shows the finished check, done shows all 3200 points and the finished check (`instant` = the gate was already passed when the page opened, so the css draws it with no transition). The scene is decoration (aria-hidden). Every timer goes through the clock of src/lib/sceneRuntime.ts, which stop() clears; the target's setInterval is a chain of clock.after, so that nothing outlives stop(). `data-k` on the root (0 = running, 1 = the two runs shown, 2 = the check passed) is what the css reads. The points are drawn on the canvas, which cannot read css variables, so the three colours are written here. Reduced motion shows all 3200 points and the finished check. Fonts are imported here, so only a page that shows this scene downloads them.
const SIZE = 300 // the canvas is 300 by 300; a point is placed at (x, 1 - y) of it
const TRIALS = 3200
const SEED = 7
const EXACT = [Math.PI, (4 * Math.PI) / 3, 0.5072972343] // pi, the volume of the unit ball, the chance of a shared birthday among 23 people
const INSIDE = "#b4f04e" // a point inside the quarter circle
const OUTSIDE = "#ff7a59" // a point outside it
const FRAME = "#8a7fc0" // the square and the quarter circle

type Bench = { n: number; inside: number; ball: number; shared: number; next: () => number }
// A small seeded random generator (the same numbers for the same seed, in every browser) with the counts of one run.
function bench(seed: number): Bench {
  let a = seed
  const next = (): number => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return { n: 0, inside: 0, ball: 0, shared: 0, next }
}
const seen = new Uint8Array(365)
// Runs m more trials of a bench; each trial throws a point (x, y, z) and 23 birthdays. When `ctx` is given the point is drawn.
function advance(o: Bench, m: number, ctx: CanvasRenderingContext2D | null): void {
  for (let j = 0; j < m; j++) {
    const x = o.next()
    const y = o.next()
    const z = o.next()
    const flat = x * x + y * y < 1
    if (flat) o.inside++
    if (flat && x * x + y * y + z * z < 1) o.ball++
    seen.fill(0)
    let twin = false
    for (let q = 0; q < 23; q++) {
      const day = (o.next() * 365) | 0
      if (seen[day] === 1) twin = true
      seen[day] = 1
    }
    if (twin) o.shared++
    o.n++
    if (ctx !== null) {
      ctx.fillStyle = flat ? INSIDE : OUTSIDE
      ctx.fillRect(x * SIZE, (1 - y) * SIZE, 2.4, 2.4)
    }
  }
}
// The three estimates: pi, the volume of the ball, the chance of a shared birthday.
const estimate = (o: Bench): number[] => [(4 * o.inside) / o.n, (8 * o.ball) / o.n, o.shared / o.n]

function makeBody(root: HTMLElement): SceneBody {
  const canvas = root.querySelector<HTMLCanvasElement>("canvas")
  const ctx = canvas === null ? null : canvas.getContext("2d") // null where there is no canvas (a test): the numbers are still counted
  const marks = Array.from(root.querySelectorAll<HTMLElement>(".ab-gs11-tk u"))
  const readouts = Array.from(root.querySelectorAll<HTMLElement>(".ab-gs11-gg p b"))
  const trials = root.querySelector<HTMLElement>(".ab-gs11-ft strong")
  const twins = Array.from(root.querySelectorAll<HTMLElement>(".ab-gs11-rp b"))
  let current = bench(SEED)
  let sameSeed: readonly [string, string] | undefined // two runs with the same seed: always the same, so they are run once
  const frame = (): void => {
    if (ctx === null) return
    ctx.clearRect(0, 0, SIZE, SIZE)
    ctx.strokeStyle = FRAME
    ctx.lineWidth = 2
    ctx.strokeRect(1, 1, SIZE - 2, SIZE - 2)
    ctx.beginPath()
    ctx.arc(0, SIZE, SIZE, -Math.PI / 2, 0)
    ctx.stroke()
  }
  // Shows the counts; each gauge's mark sits at 50% for the exact value and moves 50% for every 15% of error (kept between 2% and 98%).
  const paint = (): void => {
    if (trials !== null) trials.textContent = String(current.n)
    if (current.n === 0) return
    estimate(current).forEach((v, j) => {
      const readout = readouts[j]
      const mark = marks[j]
      const exact = EXACT[j]
      if (readout !== undefined) readout.textContent = v.toFixed(4)
      if (mark !== undefined && exact !== undefined) mark.style.left = Math.max(2, Math.min(98, 50 + (v / exact - 1) * (50 / 0.15))) + "%"
    })
  }
  // k = 0 running, 1 the two same-seed runs shown, 2 the check passed.
  const check = (k: number): void => {
    root.dataset.k = String(k)
    if (k === 0) return
    if (sameSeed === undefined) {
      const a = bench(SEED)
      const b = bench(SEED)
      advance(a, TRIALS, null)
      advance(b, TRIALS, null)
      sameSeed = [(estimate(a)[0] ?? 0).toFixed(6), (estimate(b)[0] ?? 0).toFixed(6)]
    }
    if (twins[0] !== undefined) twins[0].textContent = sameSeed[0]
    if (twins[1] !== undefined) twins[1].textContent = sameSeed[1]
  }
  return (state, clock, reduce) => {
    // A new run: m trials every ms milliseconds until all 3200 are done, then `after`.
    const run = (ms: number, m: number, after: () => void): void => {
      current = bench(SEED)
      frame()
      root.dataset.k = "0"
      paint()
      const step = (): void => {
        advance(current, m, ctx)
        paint()
        if (current.n >= TRIALS) after()
        else clock.after(step, ms)
      }
      clock.after(step, ms)
    }
    const finish = (): void => {
      current = bench(SEED)
      frame()
      advance(current, TRIALS, ctx)
      paint()
      check(2)
    }
    const idle = (): void => {
      if (reduce) {
        finish()
        return
      }
      run(40, 40, () => {
        clock.after(() => check(1), 400)
        clock.after(() => check(2), 1700)
        clock.after(idle, 6500)
      })
    }
    if (state === "done") finish()
    else if (state === "hold" && !reduce) run(10, 64, () => check(2))
    else idle()
  }
}

export type GateScene11Props = { state: SceneState; instant?: boolean }

export default function GateScene11({ state, instant = false }: GateScene11Props) {
  const rootRef = useGateScene(state, makeBody)
  return (
    <div ref={rootRef} className="ab-gs ab-gs11" data-s={state} data-k="0" data-instant={instant ? "true" : undefined} aria-hidden="true">
      <div className="ab-gs11-hd">
        <span className="ab-gs11-led" />
        <strong>SIMULATION BENCH</strong>
        <em>
          {"seed "}
          <b>7</b>
        </em>
      </div>
      <canvas width="300" height="300" />
      <div>
        <div className="ab-gs11-gg">
          <h6>
            {"\u03c0"}
            <em>unit disk</em>
          </h6>
          <div className="ab-gs11-tk">
            <u />
          </div>
          <p>
            <b>{"\u2014"}</b>
            <span>exact 3.14159</span>
          </p>
        </div>
        <div className="ab-gs11-gg">
          <h6>
            {"ball"}
            <em>3 dimensions</em>
          </h6>
          <div className="ab-gs11-tk">
            <u />
          </div>
          <p>
            <b>{"\u2014"}</b>
            <span>exact 4.18879</span>
          </p>
        </div>
        <div className="ab-gs11-gg">
          <h6>
            {"birthday"}
            <em>23 people</em>
          </h6>
          <div className="ab-gs11-tk">
            <u />
          </div>
          <p>
            <b>{"\u2014"}</b>
            <span>exact 0.50730</span>
          </p>
        </div>
      </div>
      <div className="ab-gs11-ft">
        <span>
          {"trials "}
          <strong>0</strong>
        </span>
        <span className="ab-gs11-rp">
          {"same seed: "}
          <b />
          {" = "}
          <b />
        </span>
        <span className="ab-gs11-sw">
          {"200 seeds "}
          <i />
          {" all pass"}
        </span>
      </div>
    </div>
  )
}
// AB:LEARN.GATE-SCENE:END
