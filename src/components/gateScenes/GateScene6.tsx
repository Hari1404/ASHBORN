import type { CSSProperties } from "react"
import { useGateScene } from "@/lib/useGateScene"
import type { SceneBody, SceneState } from "@/lib/sceneRuntime"
import "@fontsource/unbounded/latin-500.css"
import "@fontsource/unbounded/latin-800.css"
import "@fontsource/manrope/latin-400.css"
import "@fontsource/manrope/latin-600.css"
import "@fontsource/jetbrains-mono/latin-400.css"
import "@fontsource/jetbrains-mono/latin-500.css"
import "@/gateSceneBase.css"
import "@/gateScene6.css"
import "@/gatePaper.css"
import "@/gateTheme6.css"

// AB:LEARN.GATE-SCENE:START
// The scene of the hard gate PYG-6 "Ranked": the pit board of the TUESDAY LEAGUE, a table of five teams that moves as results come in, with the three tie-break rules lit one by one and three checks on the totals (Packet F3, ported from the target file Python_gates_PYG-1_to_PYG-11.html, the markup of SCN[6] and FX['PYG-6']). Gate 6 is about ranking: points first, then goal difference, then goals for, then the team's place in the list; and about checks that must hold for every table (the goals for add up to all the goals scored, the goal differences add up to 0, the points are 3 per win and 2 per draw).
// The page hands in the state of its Pass button (closed, ready, hold, done) and the scene draws it: closed and ready show the table after 5, 6, 7, 8 and 9 results in turn (2.3 s each) with arrows for the places that were won or lost, hold applies the three tie-break rules one at a time to the table of all 9 results (0.5 s each), done shows the final table with the three checks ticked (`instant` = the gate was already passed when the page opened, so the css draws it with no transition). The scene is decoration (aria-hidden). Every timer goes through the clock of src/lib/sceneRuntime.ts, which stop() clears. The five rows and the ten cells of the results strip are drawn in JSX; the body changes their text, the row's place (--ab-gs6-y) and their data attributes (data-on a lit rule, data-up and data-down a place won or lost, data-last the latest result); no class is toggled. Reduced motion shows the final table with the three rules lit and the checks still open. Fonts are imported here, so only a page that shows this scene downloads them.
const TEAMS = ["Bears", "Cranes", "Lynx", "Pikes", "Stags"]
// Who plays whom, in the order of the 10 matches; the first 9 have been played.
const FIXTURES: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [2, 3],
  [0, 2],
  [1, 4],
  [3, 4],
  [0, 3],
  [1, 2],
  [2, 4],
  [0, 4],
  [1, 3],
]
const SCORES: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [2, 0],
  [1, 2],
  [1, 1],
  [2, 0],
  [2, 2],
  [2, 1],
  [1, 0],
  [0, 2],
]
const NINE = SCORES.length

type Line = { team: number; played: number; pts: number; gf: number; ga: number; gd: number }

// The table after the first n matches. `depth` is how far ties are broken: 1 = points, 2 = then goal difference, 3 = then goals for; what is still tied stays in the order of TEAMS.
function table(n: number, depth: number): Line[] {
  const lines: Line[] = TEAMS.map((_, team) => ({ team, played: 0, pts: 0, gf: 0, ga: 0, gd: 0 }))
  for (let k = 0; k < n; k++) {
    const fixture = FIXTURES[k]
    const score = SCORES[k]
    if (fixture === undefined || score === undefined) continue
    const home = lines[fixture[0]]
    const away = lines[fixture[1]]
    if (home === undefined || away === undefined) continue
    home.played++
    away.played++
    home.gf += score[0]
    home.ga += score[1]
    away.gf += score[1]
    away.ga += score[0]
    if (score[0] > score[1]) home.pts += 3
    else if (score[0] < score[1]) away.pts += 3
    else {
      home.pts++
      away.pts++
    }
  }
  lines.forEach((x) => {
    x.gd = x.gf - x.ga
  })
  return lines.sort((x, y) => y.pts - x.pts || (depth > 1 ? y.gd - x.gd : 0) || (depth > 2 ? y.gf - x.gf : 0) || x.team - y.team)
}

// What the three checks add up to in the final table.
const FINAL = table(NINE, 3)
const FINAL_GF = FINAL.reduce((a, x) => a + x.gf, 0)
const FINAL_GD = FINAL.reduce((a, x) => a + x.gd, 0)
const FINAL_PTS = FINAL.reduce((a, x) => a + x.pts, 0)
const GOALS = SCORES.reduce((a, s) => a + s[0] + s[1], 0)
const DRAWS = SCORES.filter((s) => s[0] === s[1]).length
const WINS = NINE - DRAWS

function makeBody(root: HTMLElement): SceneBody {
  const all = <T extends HTMLElement>(sel: string): T[] => Array.from(root.querySelectorAll<T>(sel))
  const latest = root.querySelector<HTMLElement>(".ab-gs6-tk")
  const lamps = all(".ab-gs6-st u")
  const checks = all(".ab-gs6-ck p")
  const strip = all(".ab-gs6-tp i")
  // The rows stay in the order of TEAMS in the page; --ab-gs6-y says where each one stands.
  const rows = all(".ab-gs6-r").map((row) => ({
    row,
    rank: row.querySelector("b"),
    cells: Array.from(row.querySelectorAll("i")),
    move: row.querySelector("em"),
  }))
  const say = (el: Element | null | undefined, text: string | number): void => {
    if (el !== null && el !== undefined) el.textContent = String(text)
  }
  const lit = (n: number): void => lamps.forEach((u, k) => u.toggleAttribute("data-on", k < n))
  // The table after n results, with ties broken to `depth`; the arrows say how many places each team won or lost since the table before this result.
  const draw = (n: number, depth: number): void => {
    const now = table(n, depth)
    const was: number[] = []
    table(n - 1, 3).forEach((x, j) => {
      was[x.team] = j
    })
    const hideMoves = depth < 3 || n < 2
    now.forEach((x, j) => {
      const line = rows[x.team]
      if (line === undefined) return
      const moved = (was[x.team] ?? j) - j
      line.row.style.setProperty("--ab-gs6-y", String(j))
      say(line.rank, j + 1)
      say(line.cells[0], x.played)
      say(line.cells[1], x.pts)
      say(line.cells[2], (x.gd > 0 ? "+" : "") + x.gd)
      say(line.cells[3], x.gf)
      line.move?.toggleAttribute("data-up", !hideMoves && moved > 0)
      line.move?.toggleAttribute("data-down", !hideMoves && moved < 0)
      say(line.move, hideMoves ? "" : moved > 0 ? "\u25b2" + moved : moved < 0 ? "\u25bc" + -moved : "=")
    })
    strip.forEach((cell, j) => {
      const score = SCORES[j]
      say(cell, j < n && score !== undefined ? `${score[0]}-${score[1]}` : "\u00b7")
      cell.toggleAttribute("data-last", j === n - 1)
    })
    const fixture = FIXTURES[n - 1]
    const score = SCORES[n - 1]
    if (fixture !== undefined && score !== undefined) {
      say(latest, `LAST: ${(TEAMS[fixture[0]] ?? "").toUpperCase()} ${score[0]}-${score[1]} ${(TEAMS[fixture[1]] ?? "").toUpperCase()}`)
    }
  }
  // The three checks: open (a "?" and what is to be proved) or ticked (with the sums of the final table).
  const check = (ticked: boolean): void => {
    checks.forEach((p) => say(p.querySelector("i"), ticked ? "\u2713" : "?"))
    say(checks[0]?.querySelector("span"), ticked ? `GF ${FINAL_GF} = all ${GOALS} goals` : "GF = all the goals")
    say(checks[1]?.querySelector("span"), ticked ? `GD adds up to ${FINAL_GD}` : "GD adds up to 0")
    say(checks[2]?.querySelector("span"), ticked ? `Pts ${FINAL_PTS} = 3\u00d7${WINS} + 2\u00d7${DRAWS}` : "Pts = 3 per win, 2 per draw")
  }
  let q = 0 // which of the tables of 5 to 9 results the idle loop shows next
  return (state, clock, reduce) => {
    const idle = (): void => {
      lit(0)
      check(false)
      draw(reduce ? NINE : 5 + (q++ % 5), 3)
      if (reduce) {
        lit(3)
        return
      }
      clock.after(idle, 2300)
    }
    const hold = (): void => {
      check(false)
      ;[1, 2, 3].forEach((depth, k) =>
        clock.after(() => {
          lit(depth)
          draw(NINE, depth)
        }, k * 500),
      )
    }
    const done = (): void => {
      lit(3)
      draw(NINE, 3)
      check(true)
    }
    if (state === "done") done()
    else if (state === "hold" && !reduce) hold()
    else idle()
  }
}

export type GateScene6Props = { state: SceneState; instant?: boolean }

export default function GateScene6({ state, instant = false }: GateScene6Props) {
  const rootRef = useGateScene(state, makeBody)
  return (
    <div ref={rootRef} className="ab-gs ab-gs6" data-s={state} data-instant={instant ? "true" : undefined} aria-hidden="true">
      <div className="ab-gs6-pit">
        <div className="ab-gs6-hd">
          <span>TUESDAY LEAGUE</span>
          <span className="ab-gs6-tk" />
        </div>
        <div className="ab-gs6-hh">
          <span>{"#"}</span>
          <span style={{ textAlign: "left" } as CSSProperties}>TEAM</span>
          <span>P</span>
          <span>PTS</span>
          <span>GD</span>
          <span>GF</span>
          <span>MOVE</span>
        </div>
        <div className="ab-gs6-lt">
          {TEAMS.map((name) => (
            <div key={name} className="ab-gs6-r">
              <b />
              <span>{name}</span>
              <i />
              <i />
              <i />
              <i />
              <em />
            </div>
          ))}
        </div>
        <div className="ab-gs6-tp">
          {FIXTURES.map((f) => (
            <i key={f.join("-")} />
          ))}
        </div>
        <p className="ab-gs6-ft">FULL TIME</p>
      </div>
      <div className="ab-gs6-sd">
        <div className="ab-gs6-st">
          <u data-l={"1 \u00b7 POINTS"} />
          <u data-l={"2 \u00b7 GOAL DIFF"} />
          <u data-l={"3 \u00b7 GOALS FOR"} />
        </div>
        <div className="ab-gs6-ck">
          <p style={{ "--ab-gs6-k": 0 } as CSSProperties}>
            <i />
            <span />
          </p>
          <p style={{ "--ab-gs6-k": 1 } as CSSProperties}>
            <i />
            <span />
          </p>
          <p style={{ "--ab-gs6-k": 2 } as CSSProperties}>
            <i />
            <span />
          </p>
        </div>
      </div>
    </div>
  )
}
// AB:LEARN.GATE-SCENE:END
