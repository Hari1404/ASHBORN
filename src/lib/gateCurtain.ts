import type { LiteLevel } from "./lite"
import type { ResolvedGuide } from "./learnView"

// AB:LEARN.GATE-CURTAIN:START
// The curtain that closes over the Learn screen when the place that is SHOWN changes between DARK (the hub, a subject, an item card) and PAPER (a hard gate that has a document, DECISIONS_LEARN.md 19ab, Packet F3f). The owner's words: "first blur it, then fade the entire screen white, then put the content on top", and "fix the closing also".
// Three parts, in this file:
//  1. curtainWay, a pure rule: "open" (dark to paper), "close" (paper to dark) or null (dark to dark, paper to paper, no change). It reads the PLACE, not the kind of move, so the arrow of the last item card to the gate (a step) gets the curtain too, and so do an address typed in, Back, Escape and the browser's Back button.
//  2. CURTAIN and gateCurtainSteps: ONE table of every number, and the order of the phases (blur, fade, hold, reveal). A css variable, --ab-cu-k, multiplies every time (to slow it down and look at it).
//  3. playCurtain, the browser part. ONE element on document.body (above the screen, under the Menu button), made of a blur layer, a fill layer and three quiet dots. Only OPACITY is animated, by css animations that the attribute data-phase starts: the radius of the blur is never animated (that draws every frame again), and the blur layer is taken away as soon as the fill is opaque. When the fill is opaque AND everything the new page needs has been loaded (or 3 seconds went by) the new page is put on the screen UNDER it (apply, which is flushSync in the screen), two frames and the fonts later the curtain fades out, and only then do the arrival animations of the page run: while the page waits, the attribute data-curtain="held" on the root of the screen pauses every css animation below it. Nothing of the curtain stays in the page when it is over.
// It never reads the address and never loads anything: LearnScreen.tsx decides WHEN (the layout effect of the address) and gives ready (gateReady in LearnItemCard.tsx) and apply. The look is the part of src/learn.css that has the same tag. See CONNECTIONS.md C97.
export type CurtainWay = "open" | "close"
export type CurtainPhase = "blur" | "fade" | "hold" | "reveal"
export type PlaceKind = "paper" | "dark"

// Every number of the curtain, in milliseconds (the planner's defaults, 6 Dec 2026; the owner changes them afterwards). Closing is shorter than opening because Back is pressed often and nothing has to be loaded.
//  blurMs: the dark screen blurs; fadeMs: it fades to the paper (or the paper to dark); revealMs: the curtain fades out over the new page.
//  dotsAfterMs: three dots show when the paper has been opaque this long and the page is still not ready (counted from the fill being opaque). giveUpMs: counted from the press: the page is put on the screen anyway (it has its own error line and Try again).
//  fontsMs: the longest wait for document.fonts.ready after the page is on the screen. settleMs: the curtain takes the real colour of the paper in this time. quickMs: the fade out when there turned out to be nothing to put on the screen. frames: frames of the screen to wait after the page is on the screen (hiddenMs: the longest wait for them, for a tab that draws none).
//  blurPx: the radius of the blur by lite level (0 = no blur layer at all, only the colour fade). paper: the neutral paper (gate pages are hsl(h s 95%), nearly the same). dark: the colour of the Learn screen.
export const CURTAIN = {
  open: { blurMs: 260, fadeMs: 260, revealMs: 320 },
  close: { blurMs: 180, fadeMs: 220, revealMs: 300 },
  dotsAfterMs: 400,
  giveUpMs: 3000,
  fontsMs: 700,
  settleMs: 180,
  quickMs: 150,
  frames: 2,
  hiddenMs: 120,
  blurPx: [14, 8, 0],
  paper: "#f4f3f0",
  dark: "#050407",
} as const

// A place is PAPER when it is an item that has a document (a hard gate, hasGateDoc), and DARK in every other case.
export function placeKind(place: ResolvedGuide, isPaper: (tag: string) => boolean): PlaceKind {
  return place.view === "subject" && place.item !== null && isPaper(place.item) ? "paper" : "dark"
}

// Whether a change of place gets the curtain: dark to paper opens it, paper to dark closes it. Dark to dark (as before: a move or an instant swap) and paper to paper (gate to gate: a quick step) do not.
export function curtainWay(from: ResolvedGuide, to: ResolvedGuide, isPaper: (tag: string) => boolean): CurtainWay | null {
  const before = placeKind(from, isPaper)
  const after = placeKind(to, isPaper)
  if (before === "dark" && after === "paper") return "open"
  if (before === "paper" && after === "dark") return "close"
  return null
}

export type CurtainStep = { phase: CurtainPhase; ms: number | null }

// The order of the phases and how long each takes (null: it lasts as long as the page needs). The blur phase is left out where the lite level has no blur (level 2).
export function gateCurtainSteps(way: CurtainWay, lite: LiteLevel): CurtainStep[] {
  const t = CURTAIN[way]
  const steps: CurtainStep[] = []
  if (CURTAIN.blurPx[lite] > 0) steps.push({ phase: "blur", ms: t.blurMs })
  steps.push({ phase: "fade", ms: t.fadeMs }, { phase: "hold", ms: null }, { phase: "reveal", ms: t.revealMs })
  return steps
}

// The attribute of the ROOT OF THE SCREEN (not of the page root: nothing is written on html) that pauses every css animation below it. The css has the rule.
export const CURTAIN_HELD = "data-curtain"
// The css variable of the screen that multiplies every time of the curtain (the css gives it the value 1).
export const CURTAIN_SLOW = "--ab-cu-k"

export type CurtainJob = {
  way: CurtainWay
  root: HTMLElement // the root of the Learn screen: where the held mark goes, and where the slowing is read
  lite: LiteLevel
  ready: Promise<unknown> | null // everything the new page needs (gateReady), never rejecting; null: nothing to wait for (a close)
  apply: () => boolean // puts the new page on the screen NOW, in step (flushSync); false: the newest address is the place that is already shown, so there was nothing to put
  onDone?: () => void // after the curtain is gone (it ended, or it was stopped)
}

export type CurtainRun = {
  applied: () => boolean // the new page is on the screen (or it was found there already)
  cancel: () => void // the screen is going away: stop everything, apply nothing
  finishNow: () => void // end it at once (the page is on the screen and a new change has come)
}

// How much to slow the curtain down: the value of --ab-cu-k on the root of the screen, 1 when it is missing or not sensible.
export function slowOf(root: HTMLElement): number {
  const view = root.ownerDocument.defaultView
  const text = (view === null ? "" : view.getComputedStyle(root).getPropertyValue(CURTAIN_SLOW)).trim() || root.style.getPropertyValue(CURTAIN_SLOW).trim()
  const n = Number.parseFloat(text)
  return Number.isFinite(n) && n > 0 && n <= 20 ? n : 1
}

// The colour the paper of the page really has: the custom property of the page, which the theme file of each gate sets (--ab-gp-bg), as the browser worked it out. Null when the page is not a paper page or says nothing.
export function paperColourOf(root: HTMLElement): string | null {
  const page = root.querySelector<HTMLElement>('[data-look="paper"]')
  const view = root.ownerDocument.defaultView
  if (page === null || view === null) return null
  const colour = view.getComputedStyle(page).getPropertyValue("--ab-gp-bg").trim()
  return colour === "" ? null : colour
}

const PARTS = ["blur", "fill"] as const

export function playCurtain(job: CurtainJob): CurtainRun {
  const { way, root, lite } = job
  const doc = root.ownerDocument
  const win = doc.defaultView as Window & typeof globalThis
  const k = slowOf(root)
  const t = CURTAIN[way]
  const ms = (n: number): number => Math.round(n * k)

  const el = doc.createElement("div")
  el.setAttribute("data-ab-curtain", way)
  el.setAttribute("data-lite", String(lite))
  el.setAttribute("aria-hidden", "true")
  el.style.setProperty("--ab-cu-k", String(k))
  el.style.setProperty("--ab-cu-blur-ms", `${t.blurMs}ms`)
  el.style.setProperty("--ab-cu-fade-ms", `${t.fadeMs}ms`)
  el.style.setProperty("--ab-cu-rev-ms", `${t.revealMs}ms`)
  el.style.setProperty("--ab-cu-settle-ms", `${CURTAIN.settleMs}ms`)
  el.style.setProperty("--ab-cu-px", `${CURTAIN.blurPx[lite]}px`)
  el.style.setProperty("--ab-cu-fill", way === "open" ? CURTAIN.paper : CURTAIN.dark)
  for (const part of PARTS) {
    const layer = doc.createElement("i")
    layer.setAttribute("data-ab-cu", part)
    el.appendChild(layer)
  }
  const dots = doc.createElement("span")
  dots.setAttribute("data-ab-cu", "dots")
  for (let i = 0; i < 3; i += 1) dots.appendChild(doc.createElement("i"))
  el.appendChild(dots)

  let stopped = false
  let applyStarted = false
  let shown = false
  let over = false // the fill is opaque
  let ready = job.ready === null
  let gaveUp = false
  let held = false
  const timers = new Set<number>()
  const frames = new Set<number>()

  const later = (fn: () => void, delay: number): void => {
    const id = win.setTimeout(() => {
      timers.delete(id)
      if (!stopped) fn()
    }, delay)
    timers.add(id)
  }
  const release = (): void => {
    if (held) root.removeAttribute(CURTAIN_HELD)
    held = false
  }
  const stop = (): void => {
    if (stopped) return
    stopped = true
    for (const id of timers) win.clearTimeout(id)
    for (const id of frames) win.cancelAnimationFrame(id)
    timers.clear()
    frames.clear()
    release()
    el.remove()
    job.onDone?.()
  }
  const setPhase = (phase: CurtainPhase): void => el.setAttribute("data-phase", phase)

  const reveal = (quick: boolean): void => {
    release()
    el.removeAttribute("data-dots")
    el.style.setProperty("--ab-cu-rev-ms", `${quick ? CURTAIN.quickMs : t.revealMs}ms`)
    setPhase("reveal")
    later(stop, ms(quick ? CURTAIN.quickMs : t.revealMs) + 40)
  }

  // After the page is on the screen: wait for the frames of the screen, then for the fonts of its words (the words are laid out in those frames, which is when the browser asks for the fonts), at most fontsMs; then the reveal.
  const afterApply = (): void => {
    let left = CURTAIN.frames
    let revealed = false
    let fontsAsked = false
    const go = (): void => {
      if (revealed || stopped) return
      revealed = true
      reveal(false)
    }
    const fonts = (): void => {
      if (fontsAsked || stopped) return
      fontsAsked = true
      const fontsReady = (doc as Document & { fonts?: { ready?: Promise<unknown> } }).fonts?.ready
      if (fontsReady === undefined) {
        go()
        return
      }
      later(go, ms(CURTAIN.fontsMs))
      fontsReady.then(go, go)
    }
    const frame = (): void => {
      if (stopped) return
      if (left <= 0) {
        fonts()
        return
      }
      left -= 1
      const id = win.requestAnimationFrame(() => {
        frames.delete(id)
        frame()
      })
      frames.add(id)
    }
    frame()
    // A tab that is hidden draws no frames: the wait for them ends by itself.
    later(fonts, ms(CURTAIN.hiddenMs))
  }

  const tryApply = (): void => {
    if (stopped || applyStarted || !over || !(ready || gaveUp)) return
    applyStarted = true
    el.removeAttribute("data-dots")
    root.setAttribute(CURTAIN_HELD, "held")
    held = true
    let did = false
    try {
      did = job.apply()
    } catch (error) {
      stop()
      throw error
    }
    shown = true
    if (!did) {
      reveal(true)
      return
    }
    if (way === "open") {
      const colour = paperColourOf(root)
      if (colour !== null) el.style.setProperty("--ab-cu-fill", colour)
    }
    afterApply()
  }

  const enter = (phase: CurtainPhase): void => {
    setPhase(phase)
    if (phase !== "hold") return
    over = true
    if (!ready) later(() => el.setAttribute("data-dots", "on"), ms(CURTAIN.dotsAfterMs))
    tryApply()
  }

  doc.body.appendChild(el)
  const lead = gateCurtainSteps(way, lite).filter((s) => s.phase !== "reveal")
  setPhase((lead[0] as CurtainStep).phase)
  let at = 0
  for (let i = 0; i + 1 < lead.length; i += 1) {
    at += ms((lead[i] as CurtainStep).ms ?? 0)
    const next = (lead[i + 1] as CurtainStep).phase
    later(() => enter(next), at)
  }
  if (job.ready !== null) {
    const done = (): void => {
      ready = true
      tryApply()
    }
    job.ready.then(done, done)
    later(() => {
      gaveUp = true
      tryApply()
    }, ms(CURTAIN.giveUpMs))
  }

  return { applied: () => shown, cancel: stop, finishNow: stop }
}
// AB:LEARN.GATE-CURTAIN:END
