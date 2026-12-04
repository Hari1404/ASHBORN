// AB:LEARN.GATE-SCENE:START
// The small helper every gate scene is built on (Packet F2, handoff rule H). A scene is `start(root) => control`. It never calls setTimeout itself: it asks the clock, and `stop()` clears the clock, so a scene that is left leaves 0 timers behind.
// The scene is also paused while it is off screen or the tab is hidden (the clock is cleared and the root says data-paused, which pauses its css animations), and starts its loop again, from the first frame, when it is seen again. ONE IntersectionObserver per scene, removed by stop().
// Reduced motion shows the finished frame only: the scene reads it through `reduce`.
export type SceneState = "closed" | "ready" | "hold" | "done"

export type SceneClock = {
  after: (fn: () => void, ms: number) => void
  clear: () => void
  pending: () => number
}

export function makeClock(): SceneClock {
  let ids: number[] = []
  return {
    after(fn, ms) {
      ids.push(window.setTimeout(fn, ms))
    },
    clear() {
      for (const id of ids) window.clearTimeout(id)
      ids = []
    },
    pending: () => ids.length,
  }
}

export type SceneControl = {
  set: (state: SceneState) => void
  stop: () => void
}

// What a scene gives the runtime: draw the frames of one state with the clock (the clock is empty when it is called).
export type SceneBody = (state: SceneState, clock: SceneClock, reduce: boolean) => void

export function reducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export function startScene(root: HTMLElement, body: SceneBody, reduce: boolean = reducedMotion()): SceneControl {
  const clock = makeClock()
  let state: SceneState = (root.dataset.s as SceneState | undefined) ?? "closed"
  let onScreen = true
  let stopped = false
  const run = (): void => {
    clock.clear()
    if (stopped) return
    if (!onScreen || document.hidden) {
      root.dataset.paused = "true"
      return
    }
    delete root.dataset.paused
    body(state, clock, reduce)
  }
  const onVisibility = (): void => run()
  document.addEventListener("visibilitychange", onVisibility)
  let io: IntersectionObserver | null = null
  if (typeof IntersectionObserver === "function") {
    io = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1]
      if (last === undefined || last.isIntersecting === onScreen) return
      onScreen = last.isIntersecting
      run()
    })
    io.observe(root)
  }
  run()
  return {
    set(next) {
      state = next
      run()
    },
    stop() {
      stopped = true
      clock.clear()
      io?.disconnect()
      document.removeEventListener("visibilitychange", onVisibility)
    },
  }
}
// AB:LEARN.GATE-SCENE:END
