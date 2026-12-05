import { useGateScene } from "@/lib/useGateScene"
import type { SceneBody, SceneState } from "@/lib/sceneRuntime"
import "@fontsource/big-shoulders-display/latin-700"
import "@fontsource/big-shoulders-display/latin-900"
import "@fontsource/bricolage-grotesque/latin-400.css"
import "@fontsource/bricolage-grotesque/latin-600.css"
import "@fontsource/bricolage-grotesque/latin-700.css"
import "@fontsource/jetbrains-mono/latin-400.css"
import "@fontsource/jetbrains-mono/latin-500.css"
import "@fontsource/instrument-serif/latin-400.css"
import "@fontsource/instrument-serif/latin-400-italic.css"
import "@/gateSceneBase.css"
import "@/gateScene1.css"
import "@/gatePaper.css"
import "@/gateTheme1.css"

// AB:LEARN.GATE-SCENE:START
// The scene of the hard gate PYG-1 "Passed": a barrier at a gate, a traffic light and a car (Packet F3, the drawing of SCN[1] in the target file Python_gates_PYG-1_to_PYG-11.html, which has no FX and no rule with the gate number; its css, src/gateScene1.css, is written by hand from the target's rules .arm, .tl, .car and their keyframes). Gate 1 is the first gate: the barrier is shut and the light red until the Pass button is ready (the light turns amber and the arm lifts a little), held (the arm rises, the amber blinks) and passed (the light turns green, the arm is up and the car drives through).
// The page hands in the state of its Pass button (closed, ready, hold, done) and the root says it as data-s; the css draws every state, so this scene has nothing to run: its body does nothing. The hook is still used, because the runtime of src/lib/sceneRuntime.ts marks the root data-paused when the scene is off screen or the tab is hidden, and that is what stops the dashes of the road, which move for ever. `instant` = the gate was already passed when the page opened, so the css draws the finished frame with no transition. The scene is decoration (aria-hidden). The striped pattern of the barrier is drawn inside the scene (its id has the prefix of the scene), the colours of the page are the tokens --ab-gp-*, and the three colours of the lights and the stripe are written in the css and here because they are the same in every look. Fonts are imported here, so only a page that shows this scene downloads them.
function makeBody(): SceneBody {
  return () => undefined
}

export type GateScene1Props = { state: SceneState; instant?: boolean }

export default function GateScene1({ state, instant = false }: GateScene1Props) {
  const rootRef = useGateScene(state, makeBody)
  return (
    <div ref={rootRef} className="ab-gs ab-gs1" data-s={state} data-instant={instant ? "true" : undefined} aria-hidden="true">
      <svg viewBox="0 0 960 240">
        <defs>
          <pattern id="ab-gs1-stripe" width="40" height="16" patternUnits="userSpaceOnUse">
            <rect width="20" height="16" fill="#e5483f" />
            <rect x="20" width="20" height="16" fill="#fff" />
          </pattern>
        </defs>
        <rect className="ab-gs1-road" x="0" y="196" width="960" height="44" />
        <line className="ab-gs1-dash" x1="0" y1="218" x2="960" y2="218" />
        <rect className="ab-gs1-ink" x="732" y="132" width="12" height="66" rx="3" />
        <rect className="ab-gs1-booth" x="96" y="92" width="56" height="106" rx="8" />
        <text className="ab-gs1-plate" x="124" y="160" textAnchor="middle">
          PYG-1
        </text>
        <rect className="ab-gs1-acc" x="106" y="170" width="36" height="6" rx="3" />
        <g className="ab-gs1-arm">
          <rect className="ab-gs1-bar" x="124" y="92" width="610" height="16" rx="8" fill="url(#ab-gs1-stripe)" />
          <circle className="ab-gs1-hub" cx="124" cy="100" r="13" />
        </g>
        <g>
          <rect className="ab-gs1-lamps" x="838" y="26" width="52" height="142" rx="16" />
          <circle className="ab-gs1-lamp" data-l="r" cx="864" cy="60" r="14" />
          <circle className="ab-gs1-lamp" data-l="a" cx="864" cy="97" r="14" />
          <circle className="ab-gs1-lamp" data-l="g" cx="864" cy="134" r="14" />
          <rect className="ab-gs1-ink" x="860" y="168" width="8" height="30" />
        </g>
        <g transform="translate(0 148)">
          <g className="ab-gs1-car">
            <rect className="ab-gs1-body" x="0" y="22" width="100" height="26" rx="9" />
            <path className="ab-gs1-roof" d="M20 22l12-19h36l15 19z" />
            <path className="ab-gs1-glass" d="M31 22l8-14h11v14zM55 22V8h11l9 14z" />
            <circle className="ab-gs1-wheel" cx="25" cy="50" r="10" />
            <circle className="ab-gs1-wheel" cx="76" cy="50" r="10" />
          </g>
        </g>
      </svg>
    </div>
  )
}
// AB:LEARN.GATE-SCENE:END
