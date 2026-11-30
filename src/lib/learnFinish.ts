import type { ButtonAction } from "./learnStart"
import type { LearnWriteResult } from "./useLearnState"

// AB:LEARN.FINISH:START
// What the card does when an item is FINISHED (Packet B2, step 2; the sketch SKETCH2_START_END_SPEC.md, PLAN pick 7): a "Finished" stamp slams into the corner of the title tile, a green sweep crosses the tile,
// twelve sparks fly from the button and (a little later) twelve from the stamp, the button sends out a ring, the title tile dips to 99 percent, and the phone buzzes. With less motion only the stamp fades in.
// This file is the numbers, the keyframes and the rules (pure: no React, no clock of its own) plus ONE function that plays the whole thing on the elements it is given (playFinish).
// WHEN IT PLAYS is decided here too (endCounts, endIsFresh): only for an End that the database ANSWERED with ok, and only while that answer is fresh. Never on a page that opens on a finished item, never on Undo,
// never after an End whose write was lost (the picture is read again then and the card shows the finished look, without the celebration: nothing says this device ended it).
// The lasting look of a finished tile (green edge, green number, the stamp lying there) is not played: it is css, driven by data-fin on the title tile (learn.css, the block with this tag).
// The tests are in src/lib/learnFinish.test.ts. The hook that holds the refs and the waiting End is src/lib/useLearnFinish.ts.

export const SPARK_COUNT = 12
export const SPARK_MS = 620
export const SPARK_NEAR_PX = 44 // a spark flies this far, plus up to SPARK_SPREAD_PX more (a random part of it)
export const SPARK_SPREAD_PX = 26
export const SPARK_START_PX = 10 // it starts this far from the middle, so the burst is a ring and not a dot
export const STAMP_MS = 560
export const STAMP_FADE_MS = 200 // less motion: the stamp only fades in
export const STAMP_OPACITY = 0.95
export const STAMP_SPARKS_DELAY_MS = 380 // the second burst (from the stamp) and the dip of the tile come in as the stamp lands
export const DIP_DELAY_MS = 380
export const DIP_MS = 260
export const PULSE_DELAY_MS = 330
export const PULSE_MS = 900
export const PULSE_REACH_PX = 26
export const SWEEP_DELAY_MS = 100
export const SWEEP_MS = 950
export const VIBRATE_PATTERN: readonly number[] = [20, 40, 30]
export const END_FRESH_MS = 3000 // an answered End waits at most this long for the card to show the finished item
export const FINISH_EASE = "cubic-bezier(0.23, 1, 0.32, 1)"
const OK_RGB = "82, 217, 140" // the green of the finished button label (#52d98c)

// ---- Where things are ----
export type Box = { left: number; top: number; width: number; height: number }
export type Point = { x: number; y: number }

export function centerOf(box: Box): Point {
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

// A point of the window as the spark layer sees it: from the layer's own top left corner. The layer is fixed over the window, but a parent with a transform can move what "fixed" means; this makes the sparks right either way.
export function inLayer(point: Point, layer: Box): Point {
  return { x: point.x - layer.left, y: point.y - layer.top }
}

// ---- The sparks ----
export type Spark = { angle: number; distance: number }

// COUNT sparks, evenly round the circle, each flying NEAR to NEAR + SPREAD pixels. random() is handed in so a test can choose it; anything outside 0..1 (or not a number) is made to fit.
export function sparkRing(random: () => number, count: number = SPARK_COUNT): Spark[] {
  const ring: Spark[] = []
  for (let i = 0; i < count; i++) {
    const r = random()
    const part = Number.isFinite(r) ? Math.min(1, Math.max(0, r)) : 0
    ring.push({ angle: (i / count) * Math.PI * 2, distance: SPARK_NEAR_PX + part * SPARK_SPREAD_PX })
  }
  return ring
}

export function sparkFrames(spark: Spark): Keyframe[] {
  const turn = `rotate(${spark.angle}rad)`
  return [
    { transform: `${turn} translateX(${SPARK_START_PX}px)`, opacity: 1 },
    { transform: `${turn} translateX(${spark.distance}px) scaleX(0.3)`, opacity: 0 },
  ]
}

// ---- The other keyframes ----
export function stampFrames(reduced: boolean): Keyframe[] {
  if (reduced) return [{ opacity: 0 }, { opacity: STAMP_OPACITY }]
  return [
    { transform: "rotate(-22deg) scale(2.2)", opacity: 0 },
    { transform: "rotate(-5deg) scale(1)", opacity: STAMP_OPACITY },
  ]
}

export function dipFrames(): Keyframe[] {
  return [{ transform: "none" }, { transform: "scale(0.99)", offset: 0.5 }, { transform: "none" }]
}

export function pulseFrames(): Keyframe[] {
  return [{ boxShadow: `0 0 0 0 rgba(${OK_RGB}, 0.55)` }, { boxShadow: `0 0 0 ${PULSE_REACH_PX}px rgba(${OK_RGB}, 0)` }]
}

export function sweepFrames(): Keyframe[] {
  return [
    { transform: "translateX(-100%)", opacity: 1 },
    { transform: "translateX(100%)", opacity: 1 },
  ]
}

// ---- When it plays ----
// Only an End that the database answered with ok. A Start, an Undo and a refused or lost write never celebrate.
export function endCounts(action: ButtonAction, result: LearnWriteResult): boolean {
  return action === "end" && result.ok
}

// sinceMs: when the answered End came in (null: none is waiting). It counts for END_FRESH_MS; a clock that went back counts as not fresh.
export function endIsFresh(sinceMs: number | null, nowMs: number): boolean {
  if (sinceMs === null) return false
  const age = nowMs - sinceMs
  return age >= 0 && age <= END_FRESH_MS
}

// ---- Playing it ----
export type FinishTargets = {
  stamp: HTMLElement | null // the "Finished" stamp in the title tile
  sweep: HTMLElement | null // the green sweep in the title tile
  title: HTMLElement | null // the title tile (it dips)
  well: HTMLElement | null // the box round the button: the one element of the button that is never made new, so the ring stays when the button is
  layer: HTMLElement | null // the fixed layer the sparks live in
}
export type FinishEnv = {
  reduced: boolean // the person asked the device for less motion: the stamp fades in and nothing else
  random: () => number
  vibrate: ((pattern: number[]) => boolean) | null
}
export type FinishRun = { cancel: () => void }

// Plays the whole thing now. An element that is missing, or a browser with no element.animate (an old one, a test page), is simply skipped: the lasting look does not depend on any of this.
// Every animation has its own delay (nothing is waited for with a timer), so cancel() stops everything at once and takes the sparks away.
export function playFinish(targets: FinishTargets, env: FinishEnv): FinishRun {
  const animations: Animation[] = []
  const sparks: HTMLElement[] = []
  const play = (el: HTMLElement | null, frames: Keyframe[], options: KeyframeAnimationOptions): void => {
    if (el === null || typeof el.animate !== "function") return
    animations.push(el.animate(frames, options))
  }
  const burst = (at: Point, delayMs: number): void => {
    const layer = targets.layer
    if (layer === null || typeof layer.animate !== "function") return // no layer, or a browser that cannot animate: no sparks
    const from = inLayer(at, layer.getBoundingClientRect())
    for (const spark of sparkRing(env.random)) {
      const el = layer.ownerDocument.createElement("i")
      el.style.left = `${from.x}px`
      el.style.top = `${from.y}px`
      layer.appendChild(el)
      sparks.push(el)
      const one = el.animate(sparkFrames(spark), { duration: SPARK_MS, delay: delayMs, easing: FINISH_EASE })
      one.onfinish = () => el.remove()
      animations.push(one)
    }
  }

  // The places are read first, before anything moves (the middle of a box does not change when it turns or grows, but this does not depend on that).
  const wellAt = targets.well === null ? null : centerOf(targets.well.getBoundingClientRect())
  const stampAt = targets.stamp === null ? null : centerOf(targets.stamp.getBoundingClientRect())

  play(targets.stamp, stampFrames(env.reduced), { duration: env.reduced ? STAMP_FADE_MS : STAMP_MS, easing: FINISH_EASE })
  if (!env.reduced) {
    play(targets.sweep, sweepFrames(), { duration: SWEEP_MS, delay: SWEEP_DELAY_MS, easing: FINISH_EASE })
    if (wellAt !== null) burst(wellAt, 0)
    play(targets.well, pulseFrames(), { duration: PULSE_MS, delay: PULSE_DELAY_MS, easing: FINISH_EASE })
    if (stampAt !== null) burst(stampAt, STAMP_SPARKS_DELAY_MS)
    // "add": the dip goes on top of whatever transform the tile has, so it never replaces it.
    play(targets.title, dipFrames(), { duration: DIP_MS, delay: DIP_DELAY_MS, easing: FINISH_EASE, composite: "add" })
    env.vibrate?.([...VIBRATE_PATTERN])
  }

  return {
    cancel: () => {
      for (const one of animations) one.cancel()
      animations.length = 0
      for (const el of sparks) el.remove()
      sparks.length = 0
    },
  }
}
// AB:LEARN.FINISH:END
