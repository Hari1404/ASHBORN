// AB:LEARN.LABEL:START
// The label a learn session carries (DECISIONS_LEARN.md 19a, 19g and 19o): two answers and a kind.
//   what = "Working on":     "item:PY-13", "gate:PYG-4" (the gate TAG, not the region key), or null
//   via  = "Learning from":  a source path such as "own" or "coursera/ibm-python/m1/1.3", or null
//   kind = "first" (first pass), "review" (working again on a finished item or a passed gate) or "redo" (a timed run
//          of a finished item or a passed gate); null exactly when what is null (the database checks it too)
// The fourth saved field, learn_finished (a redo that ended as Finished or as Stopped), belongs to a SAVED session, so it
// is not part of the label that Start sends: see LearnSessionUse in learnRules.ts.
// Pure functions: no screen, no database call. The tests are in src/lib/learnLabel.test.ts.
// The SHAPES below are also checked by the database (Packet B1): see CONNECTIONS.md C66.
// Whether the item or the gate EXISTS is not checked here: the app checks it against the content.
import { FROZEN_GATE_TAGS, FROZEN_REGION_KEYS } from "../data/learn/frozenIds"
import { findSource, isSourcePath } from "./learnSources"

export type LearnWhat = { kind: "item"; id: string } | { kind: "gate"; tag: string }

export type LearnKind = "first" | "review" | "redo"
export const LEARN_KINDS: readonly LearnKind[] = ["first", "review", "redo"]

export type LearnLabel = { what: string | null; via: string | null; kind: LearnKind | null }

// An item id: two capital letters, a hyphen, one to three digits (PY-13, NP-4, PD-25).
export const ITEM_ID_SHAPE = /^[A-Z]{2}-[0-9]{1,3}$/
// The label of a gate is its TAG (gate:PYG-4): the prefix of the items of the subject, a G, a dash and the place of the
// region in its subject (PYG-4, NPG-1, LAG-3).
export const GATE_LABEL_SHAPE = /^[A-Z]{2}G-[0-9]{1,2}$/
// A REGION key is something else: the subject id, a slash and the region id (python/D, numpy/NP-A, terminal/TA). It is not
// part of a label, but the content checks (learnData.ts) and the time totals (learnRules.ts) use it.
export const REGION_KEY_SHAPE = /^[a-z]{2,12}\/[A-Z0-9-]{1,6}$/

// The region key of a gate tag (PYG-4 gives python/D), from the two frozen lists, which are in the same order (C80). Null for
// a tag that is not one of the 36.
const GATE_KEY_OF_TAG: ReadonlyMap<string, string> = new Map(FROZEN_GATE_TAGS.map((tag, at) => [tag, FROZEN_REGION_KEYS[at] ?? ""]))
export function gateRegionKey(tag: string): string | null {
  const key = GATE_KEY_OF_TAG.get(tag)
  return key === undefined || key === "" ? null : key
}

export function parseWhat(text: unknown): LearnWhat | null {
  if (typeof text !== "string") return null
  if (text.startsWith("item:")) {
    const id = text.slice(5)
    return ITEM_ID_SHAPE.test(id) ? { kind: "item", id } : null
  }
  if (text.startsWith("gate:")) {
    const tag = text.slice(5)
    return GATE_LABEL_SHAPE.test(tag) ? { kind: "gate", tag } : null
  }
  return null
}

export function whatText(what: LearnWhat): string {
  return what.kind === "item" ? `item:${what.id}` : `gate:${what.tag}`
}

export function isEmptyLearnLabel(label: LearnLabel): boolean {
  return label.what === null && label.via === null && label.kind === null
}

// The shape problems of a label. An empty list means the shapes are right.
export function learnLabelProblems(label: LearnLabel): string[] {
  const problems: string[] = []
  if (label.what !== null && parseWhat(label.what) === null) problems.push(`bad what: ${label.what}`)
  if (label.via !== null && !isSourcePath(label.via)) problems.push(`bad source: ${label.via}`)
  if (label.kind !== null && !(LEARN_KINDS as readonly string[]).includes(label.kind)) problems.push(`bad kind: ${String(label.kind)}`)
  // The kind is set exactly when what is set (the database checks the same on both timer tables).
  if (label.what !== null && label.kind === null) problems.push("missing kind")
  if (label.what === null && label.kind !== null) problems.push("kind without what")
  return problems
}

// One session has ONE label (Q5): no tag, a timer tag, or a learn label. A timer tag together with learn
// fields is "invalid"; the database refuses it too.
export type SessionLabelKind = "none" | "timer" | "learn" | "invalid"
export function sessionLabelKind(tagId: string | null, label: LearnLabel): SessionLabelKind {
  const hasLearn = !isEmptyLearnLabel(label)
  if (tagId !== null && hasLearn) return "invalid"
  if (hasLearn) return learnLabelProblems(label).length === 0 ? "learn" : "invalid"
  return tagId !== null ? "timer" : "none"
}

// The words for a source in the tap line: "own practice", or "via Coursera IBM Python 1.3".
export function learnSourceLine(via: string): string {
  const node = findSource(via)
  if (!node) return `via ${via}`
  return node.kind === "own" ? node.say : `via ${node.say}`
}

// The label as one line for the tap line and the dial: the parts are joined by a middle dot, for example
// PY-2, a dot, then "via Coursera IBM Python 1.3". A source with no item starts with "No item". A review
// starts with "Review of NP-3", a redo with "Redo of NP-3", and a gate is written as "Gate PYG-4".
// The title of the item, the quality and the minutes are added by the screen. Null when the label is empty.
// A middle dot with a space on each side. It is written as an escape so that the file stays plain ASCII.
export const PART_SEPARATOR = " \u00b7 "

export function learnLabelLine(label: LearnLabel): string | null {
  if (isEmptyLearnLabel(label)) return null
  const parts: string[] = []
  if (label.what === null) {
    parts.push("No item")
  } else {
    const what = parseWhat(label.what)
    const head = what === null ? label.what : what.kind === "item" ? what.id : `Gate ${what.tag}`
    parts.push(label.kind === "review" ? `Review of ${head}` : label.kind === "redo" ? `Redo of ${head}` : head)
  }
  if (label.via !== null) parts.push(learnSourceLine(label.via))
  return parts.join(PART_SEPARATOR)
}
// AB:LEARN.LABEL:END
