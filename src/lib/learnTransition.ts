import type { SubjectId } from "../data/learn/subjectColours"
import type { ResolvedGuide } from "./learnView"

// AB:LEARN.TRANSITION:START
// How the Learn screen moves between a subject and an item card (Packet 12B2, DECISIONS_LEARN.md 19j; the preview page ASHBORN_Learn_subjects_item_card.html, "openItem" and "closeItem").
// Two parts, both small:
//  1. cardMove: a pure rule. Given the place that is shown and the place the address now names, it says whether the screen OPENS a card (subject, then item), CLOSES one (item, then subject) or STEPS (item, then another item of the same subject), or null for any other change (hub to subject, subject to subject, a notice). No clock, no screen.
//  2. playMove: the browser part. Where the browser has document.startViewTransition and the person did not ask for less motion, the update is played as a view transition: the tile that was pressed and the title tile of the card carry the same view-transition-name (VT_NAME) at the right moments, so the browser moves one into the other. Anywhere else the update is simply done at once (the tests, an old browser, less motion).
// Only OPEN and CLOSE are played as a move. STEP is done at once (a person steps again and again, so it must not wait), and the card plays its own quick entrance for it (data-enter="step").
// The look of the move (how long, how it eases) is the part of src/learn.css that has the same tag. See CONNECTIONS.md C79.
export const VT_NAME = "itm"

export type CardMove =
  | { kind: "open"; subject: SubjectId; item: string } // item: the one now opened
  | { kind: "close"; subject: SubjectId; item: string } // item: the one just left (its tile is where the card goes back to)
  | { kind: "step"; subject: SubjectId; item: string; from: string }

export function cardMove(from: ResolvedGuide, to: ResolvedGuide): CardMove | null {
  if (from.view !== "subject" || to.view !== "subject" || from.subject !== to.subject) return null
  if (from.item === null && to.item !== null) return { kind: "open", subject: to.subject, item: to.item }
  if (from.item !== null && to.item === null) return { kind: "close", subject: to.subject, item: from.item }
  if (from.item !== null && to.item !== null && from.item !== to.item) return { kind: "step", subject: to.subject, item: to.item, from: from.item }
  return null
}

// How the card arrives: "step" only for a step, "open" for everything else (a card opened from a tile, or from an address typed in).
export function enterOf(move: CardMove | null): "open" | "step" {
  return move !== null && move.kind === "step" ? "step" : "open"
}

// Whether a move can be played as a view transition here.
export function canMove(doc: Pick<Document, "startViewTransition"> | null, reduced: boolean): boolean {
  return !reduced && doc !== null && typeof doc.startViewTransition === "function"
}

// The shared name goes on and comes off one element at a time: two elements with the same name at the same moment cancel the whole transition.
export function nameForMove(el: HTMLElement | null): void {
  if (el !== null) el.style.viewTransitionName = VT_NAME
}

export function unnameForMove(el: HTMLElement | null): void {
  if (el !== null) el.style.viewTransitionName = ""
}

// Plays `update` as a view transition when it can, and returns the transition (or null when the update was done at once).
// `update` must change the screen in step (React's flushSync), because the browser takes its picture of the new state right after it returns.
// `after` runs when the transition is over, whether it ended, was skipped or broke: it is where the names are taken off. It runs at once when nothing was played.
export function playMove(doc: Document | null, reduced: boolean, update: () => void, after: () => void): ViewTransition | null {
  if (!canMove(doc, reduced) || doc === null) {
    update()
    after()
    return null
  }
  const transition = doc.startViewTransition(update)
  const done = (): void => after()
  transition.finished.then(done, done)
  return transition
}
// AB:LEARN.TRANSITION:END
