import { useEffect, useRef } from "react"
import { startScene, type SceneBody, type SceneState } from "@/lib/sceneRuntime"
import "@fontsource/playfair-display/latin-700.css"
import "@fontsource/playfair-display/latin-900.css"
import "@fontsource/libre-franklin/latin-400.css"
import "@fontsource/libre-franklin/latin-700.css"
import "@fontsource/source-code-pro/latin-400.css"
import "@fontsource/source-code-pro/latin-500.css"
import "@fontsource/source-code-pro/latin-600.css"
import "@/gateScene10.css"
import "@/gatePaper.css"
import "@/gateTheme10.css"

// AB:LEARN.GATE-SCENE:START
// The scene of the hard gate PYG-10 "Close enough": a drone compass that reads 24 numbers, each of which should be 1 (Packet F2, ported from the target file Python_gates_PYG-1_to_PYG-11.html, SCN[10] and FX['PYG-10']). Gate 10 is about numbers that are almost right: a healthy reading is 1.0000000003, the bad ones are nan, inf, zeros and dust (1e-9).
// The page hands in the state of its Pass button (closed, ready, hold, done) and the scene draws it: closed and ready replay the 24 readings in a loop, hold runs them fast, done shows the finished frame (`instant` = the gate was already passed when the page opened, so the finished frame is there from the first paint with no replay).
// It is decoration (aria-hidden). Every timer goes through the clock of src/lib/sceneRuntime.ts, which stop() clears. Fonts (Playfair Display 700, Source Code Pro 500, latin only) are imported here, so only a page that shows this scene downloads them.
const KINDS = "hhhnhhfhhhzhhdhhnhhhfhhd".split("")
const LEGEND: ReadonlyArray<readonly [string, string]> = [
  ["h", "healthy"],
  ["n", "nan"],
  ["f", "inf"],
  ["z", "zeros"],
  ["d", "dust"],
]
const TESTS: ReadonlyArray<readonly [string, string, boolean]> = [
  ["0.1 + 0.2 == 0.3", "False", true],
  ["abs(a - b) <= 1e-9", "True", false],
  ["x != x   # nan", "True", false],
]
const WORDS: Record<string, string> = { h: "1.0000000003", n: "nan", f: "inf", z: "0.0", d: "1e-9" }
const CELLS = KINDS.length

function makeBody(root: HTMLElement): SceneBody {
  const cells = Array.from(root.querySelectorAll<HTMLElement>(".ab-gs10-strip > i"))
  const needle = root.querySelector<HTMLElement>(".ab-gs10-needle")
  const value = root.querySelector<HTMLElement>(".ab-gs10-val b")
  const rows = Array.from(root.querySelectorAll<HTMLElement>(".ab-gs10-row"))
  const counts = Array.from(root.querySelectorAll<HTMLElement>(".ab-gs10-legend b"))
  // k: 0 reading, 1 all read, 2 done. n: how many readings are in. t: how many of the 3 test lines are lit. done: the closing frame.
  const view = (k: number, n: number, t: number, done: boolean): void => {
    root.dataset.k = String(k)
    const sum: Record<string, number> = { h: 0, n: 0, f: 0, z: 0, d: 0 }
    const x = KINDS[n - 1] ?? "h"
    cells.forEach((cell, i) => {
      if (i < n) sum[KINDS[i] ?? "h"] = (sum[KINDS[i] ?? "h"] ?? 0) + 1
      if (i < n) cell.dataset.k = KINDS[i] ?? "h"
      else delete cell.dataset.k
      if (i === n - 1 && !done) cell.dataset.now = "true"
      else delete cell.dataset.now
    })
    LEGEND.forEach(([kind], j) => {
      const el = counts[j]
      if (el !== undefined) el.textContent = String(sum[kind] ?? 0)
    })
    if (value !== null) {
      value.textContent = done ? "close enough" : n > 0 ? (WORDS[x] ?? "") : "\u2014"
      if (done) value.dataset.tone = "ok"
      else if (n > 0 && x !== "h") value.dataset.tone = "bad"
      else delete value.dataset.tone
    }
    if (needle !== null) {
      const turn = done || n === 0 ? 0 : x === "h" ? ((((n * 37) % 11) - 5) * 0.6) : ((n % 2) * 2 - 1) * (60 + n * 3)
      needle.style.rotate = `${turn}deg`
    }
    rows.forEach((row, i) => {
      row.dataset.shown = i < t ? "true" : "false"
    })
  }
  const finish = (): void => view(2, CELLS, 3, true)
  return (state, clock, reduce) => {
    const idle = (): void => {
      if (reduce) {
        finish()
        return
      }
      for (let i = 0; i <= CELLS; i++) clock.after(() => view(0, i, 0, false), 300 + i * 220)
      for (const j of [1, 2, 3]) clock.after(() => view(1, CELLS, j, false), 6000 + j * 700)
      clock.after(finish, 8800)
      clock.after(idle, 13000)
    }
    if (state === "done") finish()
    else if (state === "hold" && !reduce) {
      for (let i = 0; i <= CELLS; i++) clock.after(() => view(0, i, 0, false), i * 45)
      for (const j of [1, 2, 3]) clock.after(() => view(1, CELLS, j, false), 1100 + j * 120)
    } else idle()
  }
}

export type GateScene10Props = { state: SceneState; instant?: boolean }

export default function GateScene10({ state, instant = false }: GateScene10Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const control = useRef<ReturnType<typeof startScene> | null>(null)
  const first = useRef(state)
  useEffect(() => {
    const root = rootRef.current
    if (root === null) return undefined
    root.dataset.s = first.current
    const run = startScene(root, makeBody(root))
    control.current = run
    return () => {
      run.stop()
      control.current = null
    }
  }, [])
  useEffect(() => {
    const root = rootRef.current
    if (root === null) return
    root.dataset.s = state
    control.current?.set(state)
  }, [state])
  return (
    <div ref={rootRef} className="ab-gs10" data-s={state} data-k={state === "done" ? "2" : "0"} data-instant={instant ? "true" : undefined} aria-hidden="true">
      <div className="ab-gs10-hd">
        <span className="ab-gs10-led" />
        <strong>DRONE COMPASS</strong>
        <em>{`24 readings \u00b7 each length should be 1`}</em>
      </div>
      <div className="ab-gs10-dial">
        <div className="ab-gs10-ring" />
        <div className="ab-gs10-needle" />
        <div className="ab-gs10-val">
          <small>length</small>
          <b>{"\u2014"}</b>
        </div>
      </div>
      <div className="ab-gs10-checks">
        {TESTS.map(([code, result, bad]) => (
          <div key={code} className="ab-gs10-row" data-bad={bad ? "true" : undefined} data-shown="false">
            <code>{code}</code>
            <b>{result}</b>
          </div>
        ))}
        <div className="ab-gs10-legend">
          {LEGEND.map(([kind, word]) => (
            <span key={kind}>
              <i data-k={kind} />
              {`${word} `}
              <b>0</b>
            </span>
          ))}
        </div>
      </div>
      <div className="ab-gs10-strip">
        {KINDS.map((_, i) => (
          <i key={i} />
        ))}
      </div>
    </div>
  )
}
// AB:LEARN.GATE-SCENE:END
