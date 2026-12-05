import { useEffect, useRef } from "react"
import { startScene, type SceneBody, type SceneControl, type SceneState } from "@/lib/sceneRuntime"

// AB:LEARN.GATE-SCENE:START
// The one hook that every scene of the hard gates (src/components/gateScenes/GateSceneN.tsx, N = 1 to 9 and 11) uses to start and stop its scene (Packet F3; PYG-10 has the same few lines in its own file). The page hands in the state of its Pass button; the root says it as data-s (the css reads it), and the runtime of src/lib/sceneRuntime.ts draws the frames of that state with its clock. `makeBody` is called once, when the root is mounted, with the root, and returns the function that draws a state. The hook adds nothing else: no listener, no observer of its own (the runtime has the one IntersectionObserver), and stop() on unmount clears every timer.
export function useGateScene(state: SceneState, makeBody: (root: HTMLElement) => SceneBody) {
  const rootRef = useRef<HTMLDivElement>(null)
  const control = useRef<SceneControl | null>(null)
  const first = useRef(state)
  const make = useRef(makeBody)
  useEffect(() => {
    const root = rootRef.current
    if (root === null) return undefined
    root.dataset.s = first.current
    const run = startScene(root, make.current(root))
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
  return rootRef
}
// AB:LEARN.GATE-SCENE:END
