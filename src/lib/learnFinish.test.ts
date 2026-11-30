// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  DIP_DELAY_MS,
  DIP_MS,
  END_FRESH_MS,
  PULSE_DELAY_MS,
  PULSE_MS,
  SPARK_COUNT,
  SPARK_MS,
  SPARK_NEAR_PX,
  SPARK_SPREAD_PX,
  STAMP_FADE_MS,
  STAMP_MS,
  STAMP_SPARKS_DELAY_MS,
  SWEEP_DELAY_MS,
  SWEEP_MS,
  VIBRATE_PATTERN,
  centerOf,
  dipFrames,
  endCounts,
  endIsFresh,
  inLayer,
  playFinish,
  pulseFrames,
  sparkFrames,
  sparkRing,
  stampFrames,
  sweepFrames,
  type FinishTargets,
} from "./learnFinish"

// The finish of an item (learnFinish.ts): the numbers and keyframes as pure functions, the two rules of WHEN it plays, and playFinish on real elements with a recording stand-in for element.animate
// (jsdom has none). What the card and the hook do with it is tested in useLearnFinish.test.tsx and LearnItemCard.finish.test.tsx.

class FakeAnimation {
  cancelled = false
  onfinish: (() => void) | null = null
  cancel(): void {
    this.cancelled = true
  }
  finish(): void {
    this.onfinish?.()
  }
}
type Call = { el: HTMLElement; frames: Keyframe[]; options: KeyframeAnimationOptions; anim: FakeAnimation }

let calls: Call[] = []
function installAnimate(): void {
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    writable: true,
    value: function (this: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
      const anim = new FakeAnimation()
      calls.push({ el: this, frames, options, anim })
      return anim
    },
  })
}
function removeAnimate(): void {
  delete (HTMLElement.prototype as { animate?: unknown }).animate
}

function boxed(el: HTMLElement, left: number, top: number, width: number, height: number): HTMLElement {
  el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect
  return el
}

function targets(): FinishTargets & { stamp: HTMLElement; sweep: HTMLElement; title: HTMLElement; well: HTMLElement; layer: HTMLElement } {
  const make = (): HTMLElement => document.body.appendChild(document.createElement("div"))
  return {
    stamp: boxed(make(), 300, 40, 100, 30), // middle 350, 55
    sweep: boxed(make(), 0, 0, 400, 200),
    title: boxed(make(), 0, 0, 400, 200),
    well: boxed(make(), 20, 500, 224, 58), // middle 132, 529
    layer: boxed(make(), 5, 7, 1000, 700), // its own corner is 5, 7
  }
}
const sparksOf = (layer: HTMLElement): HTMLElement[] => Array.from(layer.querySelectorAll<HTMLElement>("i"))
const callsOn = (el: HTMLElement): Call[] => calls.filter((c) => c.el === el)

beforeEach(() => {
  calls = []
  installAnimate()
})
afterEach(() => {
  removeAnimate()
  document.body.innerHTML = ""
})

describe("where things are", () => {
  it("the middle of a box, and a point as the layer sees it", () => {
    expect(centerOf({ left: 10, top: 20, width: 100, height: 50 })).toEqual({ x: 60, y: 45 })
    expect(inLayer({ x: 60, y: 45 }, { left: 5, top: 7, width: 1, height: 1 })).toEqual({ x: 55, y: 38 })
  })
})

describe("the sparks", () => {
  it("makes SPARK_COUNT sparks evenly round the circle", () => {
    expect(SPARK_COUNT).toBe(12)
    const ring = sparkRing(() => 0)
    expect(ring).toHaveLength(12)
    ring.forEach((spark, i) => expect(spark.angle).toBeCloseTo((i / 12) * Math.PI * 2, 10))
  })
  it("flies NEAR plus a random part of SPREAD (44 to 70 px)", () => {
    expect(sparkRing(() => 0)[0]?.distance).toBe(SPARK_NEAR_PX)
    expect(sparkRing(() => 1)[0]?.distance).toBe(SPARK_NEAR_PX + SPARK_SPREAD_PX)
    expect(sparkRing(() => 0.5)[0]?.distance).toBe(57)
    expect(SPARK_NEAR_PX).toBe(44)
    expect(SPARK_SPREAD_PX).toBe(26)
  })
  it("a random number that does not fit (below 0, above 1, not a number) is made to fit", () => {
    expect(sparkRing(() => -3)[0]?.distance).toBe(44)
    expect(sparkRing(() => 9)[0]?.distance).toBe(70)
    expect(sparkRing(() => Number.NaN)[0]?.distance).toBe(44)
  })
  it("asks the random function once for every spark", () => {
    const random = vi.fn(() => 0.1)
    sparkRing(random)
    expect(random).toHaveBeenCalledTimes(12)
  })
  it("the keyframes start 10 px out, fully seen, and end at the distance, squeezed and gone", () => {
    const frames = sparkFrames({ angle: 1.5, distance: 60 })
    expect(frames).toEqual([
      { transform: "rotate(1.5rad) translateX(10px)", opacity: 1 },
      { transform: "rotate(1.5rad) translateX(60px) scaleX(0.3)", opacity: 0 },
    ])
  })
})

describe("the other keyframes", () => {
  it("the stamp turns from -22 degrees and 2.2 times as big to -5 degrees and its own size", () => {
    expect(stampFrames(false)).toEqual([
      { transform: "rotate(-22deg) scale(2.2)", opacity: 0 },
      { transform: "rotate(-5deg) scale(1)", opacity: 0.95 },
    ])
  })
  it("with less motion the stamp only fades in (no turn, no size)", () => {
    expect(stampFrames(true)).toEqual([{ opacity: 0 }, { opacity: 0.95 }])
  })
  it("the tile dips to 99 percent half way and comes back", () => {
    expect(dipFrames()).toEqual([{ transform: "none" }, { transform: "scale(0.99)", offset: 0.5 }, { transform: "none" }])
  })
  it("the ring grows from nothing to 26 px and fades", () => {
    expect(pulseFrames()).toEqual([{ boxShadow: "0 0 0 0 rgba(82, 217, 140, 0.55)" }, { boxShadow: "0 0 0 26px rgba(82, 217, 140, 0)" }])
  })
  it("the sweep crosses the tile from the left edge to the right", () => {
    expect(sweepFrames()).toEqual([
      { transform: "translateX(-100%)", opacity: 1 },
      { transform: "translateX(100%)", opacity: 1 },
    ])
  })
})

describe("when it plays", () => {
  it("only an End that was answered with ok counts", () => {
    expect(endCounts("end", { ok: true })).toBe(true)
    expect(endCounts("end", { ok: false, kind: "NO_CONNECTION", text: "x" })).toBe(false)
    expect(endCounts("end", { ok: false, kind: "BUSY", text: "x" })).toBe(false)
  })
  it("a Start and an Undo never count, however they were answered", () => {
    expect(endCounts("start-own", { ok: true })).toBe(false)
    expect(endCounts("start-co", { ok: true })).toBe(false)
    expect(endCounts("undo", { ok: true })).toBe(false)
  })
  it("an answered End is fresh for END_FRESH_MS and not a moment longer", () => {
    expect(END_FRESH_MS).toBe(3000)
    expect(endIsFresh(1000, 1000)).toBe(true)
    expect(endIsFresh(1000, 1000 + END_FRESH_MS)).toBe(true)
    expect(endIsFresh(1000, 1000 + END_FRESH_MS + 1)).toBe(false)
  })
  it("no End waiting, or a clock that went back, is not fresh", () => {
    expect(endIsFresh(null, 5000)).toBe(false)
    expect(endIsFresh(5000, 4999)).toBe(false)
  })
})

describe("playFinish", () => {
  const env = (over: Partial<Parameters<typeof playFinish>[1]> = {}): Parameters<typeof playFinish>[1] => ({
    reduced: false,
    random: () => 0,
    vibrate: vi.fn(() => true),
    ...over,
  })

  it("plays the stamp for 560 ms with the slam keyframes", () => {
    const t = targets()
    playFinish(t, env())
    const stamp = callsOn(t.stamp)
    expect(stamp).toHaveLength(1)
    expect(stamp[0]?.frames).toEqual(stampFrames(false))
    expect(stamp[0]?.options.duration).toBe(STAMP_MS)
    expect(STAMP_MS).toBe(560)
    expect(stamp[0]?.options.delay).toBeUndefined()
  })
  it("plays the sweep for 950 ms, 100 ms late", () => {
    const t = targets()
    playFinish(t, env())
    const sweep = callsOn(t.sweep)
    expect(sweep).toHaveLength(1)
    expect(sweep[0]?.options.duration).toBe(SWEEP_MS)
    expect(sweep[0]?.options.delay).toBe(SWEEP_DELAY_MS)
    expect([SWEEP_MS, SWEEP_DELAY_MS]).toEqual([950, 100])
  })
  it("sends the ring out of the well 330 ms late, for 900 ms", () => {
    const t = targets()
    playFinish(t, env())
    const ring = callsOn(t.well)
    expect(ring).toHaveLength(1)
    expect(ring[0]?.frames).toEqual(pulseFrames())
    expect(ring[0]?.options.delay).toBe(PULSE_DELAY_MS)
    expect(ring[0]?.options.duration).toBe(PULSE_MS)
    expect([PULSE_DELAY_MS, PULSE_MS]).toEqual([330, 900])
  })
  it("dips the title tile 380 ms late for 260 ms, ADDED to whatever transform it has", () => {
    const t = targets()
    playFinish(t, env())
    const dip = callsOn(t.title)
    expect(dip).toHaveLength(1)
    expect(dip[0]?.frames).toEqual(dipFrames())
    expect(dip[0]?.options.delay).toBe(DIP_DELAY_MS)
    expect(dip[0]?.options.duration).toBe(DIP_MS)
    expect(dip[0]?.options.composite).toBe("add")
    expect([DIP_DELAY_MS, DIP_MS]).toEqual([380, 260])
  })
  it("flies twelve sparks at once from the middle of the well and twelve 380 ms later from the middle of the stamp", () => {
    const t = targets()
    playFinish(t, env())
    const sparks = sparksOf(t.layer)
    expect(sparks).toHaveLength(24)
    const sparkCalls = calls.filter((c) => c.el.tagName === "I")
    expect(sparkCalls).toHaveLength(24)
    const first = sparkCalls.slice(0, 12)
    const second = sparkCalls.slice(12)
    expect(first.every((c) => c.options.delay === 0 && c.options.duration === SPARK_MS)).toBe(true)
    expect(second.every((c) => c.options.delay === STAMP_SPARKS_DELAY_MS && c.options.duration === SPARK_MS)).toBe(true)
    // well middle (132, 529) and stamp middle (350, 55), both minus the layer's corner (5, 7)
    expect(first.every((c) => c.el.style.left === "127px" && c.el.style.top === "522px")).toBe(true)
    expect(second.every((c) => c.el.style.left === "345px" && c.el.style.top === "48px")).toBe(true)
  })
  it("the 24 sparks fly in 12 different directions each, with the random distance", () => {
    const t = targets()
    playFinish(t, env({ random: () => 1 }))
    const first = calls.filter((c) => c.el.tagName === "I").slice(0, 12)
    const ends = first.map((c) => c.frames[1]?.transform)
    expect(new Set(ends).size).toBe(12)
    expect(ends.every((e) => typeof e === "string" && e.includes("translateX(70px)"))).toBe(true)
  })
  it("buzzes the phone [20, 40, 30]", () => {
    const vibrate = vi.fn(() => true)
    playFinish(targets(), env({ vibrate }))
    expect(vibrate).toHaveBeenCalledTimes(1)
    expect(vibrate).toHaveBeenCalledWith([20, 40, 30])
    expect(VIBRATE_PATTERN).toEqual([20, 40, 30])
  })
  it("hands the phone a copy of the pattern, so nothing can change the constant", () => {
    const seen: number[][] = []
    playFinish(targets(), env({ vibrate: (p) => (seen.push(p), true) }))
    expect(seen[0]).not.toBe(VIBRATE_PATTERN)
  })
  it("starts 28 animations in all: stamp, sweep, ring, dip and 24 sparks", () => {
    playFinish(targets(), env())
    expect(calls).toHaveLength(28)
  })

  it("with less motion only the stamp plays, fading in for 200 ms: no sweep, no sparks, no ring, no dip, no buzz", () => {
    const t = targets()
    const vibrate = vi.fn(() => true)
    playFinish(t, env({ reduced: true, vibrate }))
    expect(calls).toHaveLength(1)
    expect(calls[0]?.el).toBe(t.stamp)
    expect(calls[0]?.frames).toEqual(stampFrames(true))
    expect(calls[0]?.options.duration).toBe(STAMP_FADE_MS)
    expect(STAMP_FADE_MS).toBe(200)
    expect(sparksOf(t.layer)).toHaveLength(0)
    expect(vibrate).not.toHaveBeenCalled()
  })

  it("takes a spark away when its animation has finished", () => {
    const t = targets()
    playFinish(t, env())
    const firstSpark = calls.find((c) => c.el.tagName === "I")
    firstSpark?.anim.finish()
    expect(sparksOf(t.layer)).toHaveLength(23)
    expect(t.layer.contains(firstSpark?.el ?? null)).toBe(false)
  })
  it("cancel stops every animation and takes every spark away, and may be called twice", () => {
    const t = targets()
    const run = playFinish(t, env())
    run.cancel()
    expect(calls.every((c) => c.anim.cancelled)).toBe(true)
    expect(sparksOf(t.layer)).toHaveLength(0)
    expect(() => run.cancel()).not.toThrow()
  })

  it("skips an element that is missing: the others still play", () => {
    const t = targets()
    const vibrate = vi.fn(() => true)
    playFinish({ ...t, stamp: null, well: null }, env({ vibrate }))
    expect(callsOn(t.stamp)).toHaveLength(0)
    expect(callsOn(t.well)).toHaveLength(0)
    expect(callsOn(t.sweep)).toHaveLength(1)
    expect(callsOn(t.title)).toHaveLength(1)
    expect(sparksOf(t.layer)).toHaveLength(0) // both bursts start from the well or the stamp
    expect(vibrate).toHaveBeenCalledTimes(1)
  })
  it("with no spark layer there are no sparks and nothing throws", () => {
    const t = targets()
    expect(() => playFinish({ ...t, layer: null }, env())).not.toThrow()
    expect(calls.filter((c) => c.el.tagName === "I")).toHaveLength(0)
    expect(calls).toHaveLength(4)
  })
  it("with no targets at all nothing throws", () => {
    const none: FinishTargets = { stamp: null, sweep: null, title: null, well: null, layer: null }
    expect(() => playFinish(none, env()).cancel()).not.toThrow()
  })
  it("in a browser with no element.animate nothing throws, no spark is left behind, and the phone still buzzes", () => {
    removeAnimate()
    const t = targets()
    const vibrate = vi.fn(() => true)
    expect(() => playFinish(t, env({ vibrate })).cancel()).not.toThrow()
    expect(sparksOf(t.layer)).toHaveLength(0)
    expect(vibrate).toHaveBeenCalledTimes(1)
  })
  it("reads the places before anything is started", () => {
    const t = targets()
    const order: string[] = []
    const wellRect = t.well.getBoundingClientRect.bind(t.well)
    t.well.getBoundingClientRect = () => (order.push("read"), wellRect())
    const animate = HTMLElement.prototype.animate
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      writable: true,
      value: function (this: HTMLElement, ...args: Parameters<typeof animate>) {
        order.push("animate")
        return animate.apply(this, args)
      },
    })
    playFinish(t, env())
    expect(order[0]).toBe("read")
  })
})
