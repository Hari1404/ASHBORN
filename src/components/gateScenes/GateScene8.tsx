import { useGateScene } from "@/lib/useGateScene"
import type { SceneBody, SceneState } from "@/lib/sceneRuntime"
import "@fontsource/chakra-petch/latin-500.css"
import "@fontsource/chakra-petch/latin-700.css"
import "@fontsource/barlow/latin-400.css"
import "@fontsource/barlow/latin-600.css"
import "@fontsource/fira-code/latin-400.css"
import "@fontsource/fira-code/latin-500.css"
import "@/gateSceneBase.css"
import "@/gateScene8.css"
import "@/gatePaper.css"
import "@/gateTheme8.css"

// AB:LEARN.GATE-SCENE:START
// The scene of the hard gate PYG-8 "Debugged": a terminal window (tiny.py) that runs the same small program six times, and a board of the five kinds of bug that stand between the program and a clean run (Packet F3, ported from the target file Python_gates_PYG-1_to_PYG-11.html, the markup of SCN[8] and FX['PYG-8']). Gate 8 is about reading what Python says and fixing one bug at a time: a program that stops before any run, an error far from the mistake, a wrong number with no error at all, a wrong idea of a function, a case nobody thought of; then the clean run, and the -O experiment (asserts are skipped, so the bug that was put back gives a wrong number and no error).
// The page hands in the state of its Pass button (closed, ready, hold, done) and the scene draws it: closed and ready show the five failing runs in turn, each followed by its bug ticked off ("FIXED") on the board (2.7 s a run), then the clean run, then again after 3.2 s; hold runs the five and the clean run fast (0.26 s each); done shows the clean run followed by the -O experiment (`instant` = the gate was already passed when the page opened, so the css draws it with no transition). The scene is decoration (aria-hidden). Every timer goes through the clock of src/lib/sceneRuntime.ts, which stop() clears. The lines of the terminal are made here at each run (the css types each one out with a delay of its own, --ab-gs8-k); the rows of the board take data attributes (data-fixed a bug that is fixed, data-now the bug of this run); no class is toggled. Reduced motion shows the clean run. Fonts are imported here, so only a page that shows this scene downloads them.
// What a line of the terminal is: an error, muted text, a warning, a prompt, good news, or plain.
type Kind = "" | "e" | "m" | "w" | "p" | "g"
type Line = readonly [Kind, string]
const RUNS: ReadonlyArray<readonly [string, readonly Line[]]> = [
  [
    "python tiny.py",
    [
      ["e", '  File "tiny.py", line 7'],
      ["", '    print("total:", sum(xs)'],
      ["e", "SyntaxError: '(' was never closed"],
      ["m", "nothing ran: not one line"],
    ],
  ],
  [
    "python tiny.py",
    [
      ["m", 'File "tiny.py", line 14, in <module>'],
      ["w", 'File "tiny.py", line 9, in checkout  \u2190 the mistake'],
      ["m", 'File "tiny.py", line 3, in tax'],
      ["e", "TypeError: can't multiply sequence by non-int"],
      ["m", "raised at line 3, caused at line 9"],
    ],
  ],
  [
    "python tiny.py",
    [
      ["", "average: 7.0"],
      ["w", "your paper says 5.0"],
      ["m", "no error, so nothing points at the line"],
    ],
  ],
  [
    "help(list.sort)",
    [
      ["", "sort(self, /, *, key=None, reverse=False)"],
      ["", "Sort the list in ascending order"],
      ["w", "and return None."],
      ["m", "so ys = xs.sort() makes ys None"],
    ],
  ],
  [
    "python tiny.py",
    [
      ["e", "IndexError: list index out of range"],
      ["w", "input was []  \u2190 never thought of"],
      ["m", "add an if for the empty case"],
    ],
  ],
]
const BUGS = RUNS.length // the bugs on the board, one per failing run
// What the terminal ends with: the clean run (the third and fourth lines are the same in every ending), and after the gate is passed the -O experiment.
const CLEAN: readonly Line[] = [
  ["p", "$ python tiny.py"],
  ["g", "average: 5.0"],
  ["g", "first of []: None"],
  ["g", "all checks passed"],
]
const EXPERIMENT: readonly Line[] = [
  ["p", "$ python tiny.py   # bug put back"],
  ["e", "AssertionError: average"],
  ["p", "$ python -O tiny.py"],
  ["w", "average: 7.0   (no error: asserts skipped)"],
]

// One line of the terminal. The class of each kind is written out in full (the check of the class names reads literal strings only).
function lineOf([kind, text]: Line, k: number): HTMLElement {
  const el = document.createElement("div")
  if (kind === "e") el.className = "ab-gs8-e"
  else if (kind === "m") el.className = "ab-gs-m"
  else if (kind === "w") el.className = "ab-gs8-w"
  else if (kind === "p") el.className = "ab-gs-p"
  else if (kind === "g") el.className = "ab-gs8-g"
  el.style.setProperty("--ab-gs8-k", String(k))
  el.textContent = text
  return el
}

function makeBody(root: HTMLElement): SceneBody {
  const screen = root.querySelector<HTMLElement>(".ab-gs8-tb")
  const footer = root.querySelector<HTMLElement>(".ab-gs8-ft")
  const left = root.querySelector<HTMLElement>(".ab-gs8-bh strong")
  const bugs = Array.from(root.querySelectorAll<HTMLElement>(".ab-gs8-bg"))
  const say = (el: HTMLElement | null, text: string | number): void => {
    if (el !== null) el.textContent = String(text)
  }
  const term = (lines: readonly Line[]): void => screen?.replaceChildren(...lines.map(lineOf))
  // The board: the first `fixed` bugs are fixed, bug `now` is the one of this run.
  const board = (fixed: number, now: number): void => {
    bugs.forEach((row, k) => {
      row.toggleAttribute("data-fixed", k < fixed)
      row.toggleAttribute("data-now", k >= fixed && k === now)
    })
    say(left, BUGS - fixed)
  }
  const run = (k: number): void => {
    const one = RUNS[k]
    if (one === undefined) return
    term([["p", "$ " + one[0]], ...one[1]])
    board(k, k)
    say(footer, `RUN ${k + 1} \u00b7 FIX ONE BUG, THEN RUN AGAIN`)
  }
  // The clean run, with the -O experiment after it when `extra` is given.
  const finish = (extra?: readonly Line[]): void => {
    term([...CLEAN, ...(extra ?? [])])
    board(BUGS, -1)
    say(footer, extra !== undefined ? "RUN 6 \u00b7 CLEAN \u00b7 THEN THE -O EXPERIMENT" : "RUN 6 \u00b7 CLEAN")
  }
  return (state, clock, reduce) => {
    const idle = (): void => {
      if (reduce) {
        finish()
        return
      }
      const step = (k: number): void => {
        if (k >= BUGS) {
          finish()
          clock.after(idle, 3200)
          return
        }
        run(k)
        clock.after(() => {
          board(k + 1, -1)
          say(footer, "FIXED \u2713 \u00b7 RUN AGAIN")
        }, 1900)
        clock.after(() => step(k + 1), 2700)
      }
      step(0)
    }
    const hold = (): void => {
      for (let j = 0; j <= BUGS; j++) clock.after(() => (j < BUGS ? run(j) : finish()), j * 260)
    }
    if (state === "done") finish(EXPERIMENT)
    else if (state === "hold" && !reduce) hold()
    else idle()
  }
}

export type GateScene8Props = { state: SceneState; instant?: boolean }

export default function GateScene8({ state, instant = false }: GateScene8Props) {
  const rootRef = useGateScene(state, makeBody)
  return (
    <div ref={rootRef} className="ab-gs ab-gs8" data-s={state} data-instant={instant ? "true" : undefined} aria-hidden="true">
      <div className="ab-gs8-tm">
        <div className="ab-gs8-tt">
          <i />
          <i />
          <i />
          <span>{"tiny.py \u2014 python"}</span>
        </div>
        <div className="ab-gs8-tb" />
        <div className="ab-gs8-ft" />
      </div>
      <div className="ab-gs8-bb">
        <div className="ab-gs8-bh">
          <span>BUGS LEFT</span>
          <strong>5</strong>
        </div>
        <div className="ab-gs8-bg">
          <u />
          <span>STOPS BEFORE ANY RUN</span>
        </div>
        <div className="ab-gs8-bg">
          <u />
          <span>ERROR FAR FROM MISTAKE</span>
        </div>
        <div className="ab-gs8-bg">
          <u />
          <span>WRONG NUMBER, NO ERROR</span>
        </div>
        <div className="ab-gs8-bg">
          <u />
          <span>WRONG IDEA OF A FUNCTION</span>
        </div>
        <div className="ab-gs8-bg">
          <u />
          <span>A CASE NOT THOUGHT OF</span>
        </div>
      </div>
    </div>
  )
}
// AB:LEARN.GATE-SCENE:END
