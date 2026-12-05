import { useGateScene } from "@/lib/useGateScene"
import type { SceneBody, SceneState } from "@/lib/sceneRuntime"
import "@fontsource/teko/latin-500.css"
import "@fontsource/teko/latin-700.css"
import "@fontsource/rubik/latin-400.css"
import "@fontsource/rubik/latin-600.css"
import "@fontsource/roboto-mono/latin-400.css"
import "@fontsource/roboto-mono/latin-500.css"
import "@/gateSceneBase.css"
import "@/gateScene9.css"
import "@/gatePaper.css"
import "@/gateTheme9.css"

// AB:LEARN.GATE-SCENE:START
// The scene of the hard gate PYG-9 "Ship it": DISPATCH BAY 9, a crane that packs three files into a box and a second desk that rebuilds the program from them (Packet F3, ported from the target file Python_gates_PYG-1_to_PYG-11.html, the markup of SCN[9] and FX['PYG-9']). Gate 9 is about shipping a project: only 3 of the 6 things on the shelf travel (dough.py, loaf.py, requirements.txt; the .venv, __pycache__ and out stay), and on the stranger's desk four commands rebuild the environment and the second run prints the same five lines as the first.
// The page hands in the state of its Pass button (closed, ready, hold, done) and the scene draws it: closed and ready replay the whole story in a loop (14 s), hold runs the same story fast (1.25 s), done shows the finished frame (`instant` = the gate was already passed when the page opened, so the css draws it with no transition). The scene is decoration (aria-hidden). Every timer goes through the clock of src/lib/sceneRuntime.ts, which stop() clears. The state of a part (lit, done, running, shown) is a data attribute (data-on, data-ok, data-run, data-tv, data-sh) that the css reads; no class is toggled. Fonts (Teko, Rubik, Roboto Mono, latin only) are imported here, so only a page that shows this scene downloads them.
// A frame is [the step that is lit (0 to 4), files in the box, files copied to the shelf, commands done, lines shown in each run]; the closing frame is drawn by finish().
type Frame = readonly [number, number, number, number, number]
const TRAVEL = [2, 3, 5] // the rows of the shelf that travel (dough.py, loaf.py, requirements.txt)
const IDLE: ReadonlyArray<readonly [number, Frame]> = [
  [0, [0, 0, 0, 0, 0]],
  [800, [0, 1, 0, 0, 0]],
  [1200, [0, 2, 0, 0, 0]],
  [1600, [0, 3, 0, 0, 0]],
  [2600, [1, 3, 0, 0, 0]],
  [4200, [2, 3, 3, 0, 0]],
  [4600, [2, 3, 3, 1, 0]],
  [5300, [2, 3, 3, 2, 0]],
  [6000, [2, 3, 3, 3, 0]],
  [6700, [2, 3, 3, 4, 0]],
  [7500, [3, 3, 3, 4, 0]],
  [8080, [3, 3, 3, 4, 1]],
  [8460, [3, 3, 3, 4, 2]],
  [8840, [3, 3, 3, 4, 3]],
  [9220, [3, 3, 3, 4, 4]],
  [9600, [3, 3, 3, 4, 5]],
]
const HOLD: ReadonlyArray<readonly [number, Frame]> = [
  [0, [0, 0, 0, 0, 0]],
  [150, [0, 3, 0, 0, 0]],
  [350, [1, 3, 0, 0, 0]],
  [550, [2, 3, 3, 1, 0]],
  [800, [2, 3, 3, 3, 0]],
  [1000, [3, 3, 3, 4, 2]],
  [1250, [3, 3, 3, 4, 5]],
]
const FINISH: Frame = [4, 3, 3, 4, 5]
const FINAL_LIST = ". .. .venv __pycache__ dough.py loaf.py requirements.txt run2.txt" // what view() writes in the closing frame; the invisible second span of the list holds it
const FINISH_AT = 10200 // the closing frame, then the story starts again
const LOOP = 14000

function makeBody(root: HTMLElement): SceneBody {
  const all = <T extends HTMLElement>(sel: string): T[] => Array.from(root.querySelectorAll<T>(sel))
  const plates = all(".ab-gs9-pl")
  const rows = all(".ab-gs9-rw")
  const count = root.querySelector<HTMLElement>(".ab-gs9-ct strong")
  const listing = root.querySelector<HTMLElement>(".ab-gs9-ls span") // the first span; the second one only holds the final list, invisible, to reserve its height
  const steps = all(".ab-gs9-sp")
  const lines = all(".ab-gs9-rc p") // 5 lines in each of the two runs
  const view = (frame: Frame, closing: boolean): void => {
    const [lit, inBox, copied, done, shown] = frame
    root.dataset.k = String(lit)
    if (count !== null) count.textContent = String(inBox)
    plates.forEach((p, i) => {
      p.toggleAttribute("data-ok", i < lit)
      p.toggleAttribute("data-on", i === lit && !closing)
    })
    rows.forEach((r, i) => {
      const t = TRAVEL.indexOf(i)
      r.toggleAttribute("data-tv", t >= 0 && t < inBox)
      const word = r.querySelector("b")
      if (word !== null) word.textContent = t < 0 ? (inBox > 0 ? "STAYS" : "") : t < copied ? "COPIED" : t < inBox ? "SEND" : ""
    })
    if (listing !== null) {
      const ls = [".", ".."]
      if (copied > 0) ls.push("dough.py", "loaf.py", "requirements.txt")
      if (done > 0) ls.splice(2, 0, ".venv")
      if (done > 3) {
        ls.splice(ls.indexOf("dough.py"), 0, "__pycache__")
        ls.push("run2.txt")
      }
      listing.textContent = ls.join("  ")
    }
    steps.forEach((p, i) => {
      p.toggleAttribute("data-ok", i < done)
      p.toggleAttribute("data-run", i === done && lit === 2)
    })
    lines.forEach((p, i) => p.toggleAttribute("data-sh", i % 5 < shown))
  }
  const finish = (): void => view(FINISH, true)
  return (state, clock, reduce) => {
    const play = (frames: ReadonlyArray<readonly [number, Frame]>): void => {
      for (const [at, frame] of frames) clock.after(() => view(frame, false), at)
    }
    const idle = (): void => {
      if (reduce) {
        finish()
        return
      }
      play(IDLE)
      clock.after(finish, FINISH_AT)
      clock.after(idle, LOOP)
    }
    if (state === "done") finish()
    else if (state === "hold" && !reduce) play(HOLD)
    else idle()
  }
}

export type GateScene9Props = { state: SceneState; instant?: boolean }

export default function GateScene9({ state, instant = false }: GateScene9Props) {
  const rootRef = useGateScene(state, makeBody)
  return (
    <div ref={rootRef} className="ab-gs ab-gs9" data-s={state} data-k="0" data-instant={instant ? "true" : undefined} aria-hidden="true">
      <div className="ab-gs9-hz" />
      <div className="ab-gs9-hd">
        <span className="ab-gs9-led" />
        <strong>
          {"DISPATCH"}
          <br />
          {"BAY 9"}
        </strong>
        <div className="ab-gs9-pl">
          <u>1</u>
          {"PACK"}
          <em>3 of 6 travel</em>
        </div>
        <div className="ab-gs9-pl">
          <u>2</u>
          {"SHIP"}
          <em>3 files in the box</em>
        </div>
        <div className="ab-gs9-pl">
          <u>3</u>
          {"REBUILD"}
          <em>3 made on the spot</em>
        </div>
        <div className="ab-gs9-pl">
          <u>4</u>
          {"COMPARE"}
          <em>5 of 5 lines match</em>
        </div>
      </div>
      <div className="ab-gs9-sh">
        <h5>
          {"ship/"}
          <span>THE SHELF</span>
        </h5>
        <div className="ab-gs9-rw">
          <span>.venv</span>
          <b />
        </div>
        <div className="ab-gs9-rw">
          <span>__pycache__</span>
          <b />
        </div>
        <div className="ab-gs9-rw">
          <span>dough.py</span>
          <b />
        </div>
        <div className="ab-gs9-rw">
          <span>loaf.py</span>
          <b />
        </div>
        <div className="ab-gs9-rw">
          <span>out</span>
          <b />
        </div>
        <div className="ab-gs9-rw">
          <span>requirements.txt</span>
          <b />
        </div>
      </div>
      <div className="ab-gs9-cv">
        <div className="ab-gs9-ct">
          {"IN THE BOX "}
          <strong>0</strong>
          {"/3"}
        </div>
        <div className="ab-gs9-bx">
          <i>3 FILES</i>
        </div>
        <div className="ab-gs9-cb" />
      </div>
      <div className="ab-gs9-dk">
        <h5>
          {"ship2/"}
          <span>{"THE STRANGER\u2019S DESK"}</span>
        </h5>
        <div className="ab-gs9-rq">
          {"requirements.txt"}
          <b>yeast==1.3.0</b>
        </div>
        <div className="ab-gs9-tm">
          <b>$ ls -a</b>
          <div className="ab-gs9-ls">
            <span />
            <span>{FINAL_LIST}</span>
          </div>
        </div>
        <div className="ab-gs9-sp">
          <u />
          <span>python3 -m venv .venv</span>
          <i />
        </div>
        <div className="ab-gs9-sp">
          <u />
          <span>source .venv/bin/activate</span>
          <i />
        </div>
        <div className="ab-gs9-sp">
          <u />
          <span>python -m pip install -r requirements.txt</span>
          <i />
        </div>
        <div className="ab-gs9-sp">
          <u />
          <span>{"python loaf.py > run2.txt"}</span>
          <i />
        </div>
      </div>
      <div className="ab-gs9-rr">
        <div className="ab-gs9-rc">
          <b>
            {"RUN 1"}
            <i>ship/out/run1.txt</i>
          </b>
          <p>
            <span>{"orders: [3, 5, 8]"}</span>
          </p>
          <p>
            <span>{"flour (kg): [1.5, 2.5, 4.0]"}</span>
          </p>
          <p>
            <span>mean flour: 2.6667</span>
          </p>
          <p>
            <span>biggest order: 8</span>
          </p>
          <p>
            <span>share of last: 0.5</span>
          </p>
        </div>
        <span>=</span>
        <div className="ab-gs9-rc">
          <b>
            {"RUN 2"}
            <i>ship2/run2.txt</i>
          </b>
          <p>
            <span>{"orders: [3, 5, 8]"}</span>
            <em>{"\u2713"}</em>
          </p>
          <p>
            <span>{"flour (kg): [1.5, 2.5, 4.0]"}</span>
            <em>{"\u2713"}</em>
          </p>
          <p>
            <span>mean flour: 2.6667</span>
            <em>{"\u2713"}</em>
          </p>
          <p>
            <span>biggest order: 8</span>
            <em>{"\u2713"}</em>
          </p>
          <p>
            <span>share of last: 0.5</span>
            <em>{"\u2713"}</em>
          </p>
        </div>
      </div>
    </div>
  )
}
// AB:LEARN.GATE-SCENE:END
