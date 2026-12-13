// AB:OVERVIEW.DAYLEARN:START
// How a saved LEARN session is drawn on the Overview day screen (DECISIONS_LEARN.md 19b, 19c, 19q, 19ac).
// Pure functions: no screen, no database call. The tests are in src/lib/dayLearn.test.ts.
//
// A session that carries a learn label takes the colour of its SUBJECT (python is the light lilac, 19c) and draws the share of
// Coursera in it as a blend (19q); the thin line under it is the quality of the session, drawn by the screen with the quality
// colour of the day. A session without a learn label is a plain timer session and is not touched here: dayLearnOf gives null.
//
// The blend uses the SAME seconds as the database (learn_time_use in supabase/learn_schema.sql): the session starts on its source
// (learn_via) and every entry of the switch log (sides) starts a new piece at its active seconds. A piece of "coursera" or
// "coursera/..." is Coursera, "own" (or no source at all) is own work, any other source counts as own work in the picture
// (the owner's words: "apart from Coursera, on my own") and is named in the words.
import { SUBJECT_COLOURS, type SubjectId } from "../data/learn/subjectColours"
import { gateRegionKey, parseWhat } from "./learnLabel"
import { LEARN_INDEX, sourceKind, type LearnIndex, type SourceSplit } from "./learnRules"
import { sourceSay } from "./learnSources"
import type { DayLearn } from "./timerApi"

// The colour of a session that has a source but no item or gate, so no subject (a plain light grey that reads on black).
export const DAY_LEARN_NEUTRAL = "#cfc8bf"
// The word for such a session in the tag bar and under the pill.
export const DAY_LEARN_NO_SUBJECT = "Learning"

// A learn pill shorter than this many minutes shows its colour only: no mark and no moving light (19b, B7).
export const DAY_LEARN_SLIVER_MINUTES = 8

export type DayLearnMark = "item" | "gate" | "source"
export type DayLearnBlend = "own" | "coursera" | "mix"

export type DayBarLearn = {
  mark: DayLearnMark // item: a notch; gate: a double edge; source only (no item, no gate): an open ring
  again: boolean // a review or a redo: the mark is hollow
  subject: SubjectId | null // null for a session with no item or gate, and for one the content does not know
  subjectName: string | null
  code: string // PY-13, PYG-4, or the word Learning
  colour: string // the subject colour, or the neutral grey
  blend: DayLearnBlend
  coursera: number // the Coursera share in whole percent: 0 for own, 100 for Coursera, 1 to 99 for a mix
  label: string // "Coursera 20 min \u00b7 own 22 min" (the title of the blend)
  words: string // the tap line after the clock: "PY-2 Variables \u00b7 via Coursera IBM Python 1.3"
  // The pieces of the hover card (DECISIONS_LEARN.md 19ad), the same facts as words but apart, so the card can set each in its own voice: the title of the item (or of the task of the gate), "" when the content does not know it; the source in words ("via Coursera IBM Python 1.3", "own practice", or the blend label when two sources were used); and "Review" or "Redo" (null for a first pass).
  title: string
  via: string
  againWord: "Review" | "Redo" | null
}

// The seconds of a saved session by where they came from. activeSeconds is the length of the session; the pieces are cut at the
// active seconds of the switch log, in the order the log has them, and never past the end of the session.
export function sessionSplit(learn: DayLearn, activeSeconds: number): SourceSplit {
  const split: SourceSplit = { coursera: 0, own: 0, other: 0 }
  const total = Number.isFinite(activeSeconds) && activeSeconds > 0 ? activeSeconds : 0
  const pieces: { via: string | null; from: number }[] = [{ via: learn.via, from: 0 }]
  for (const side of learn.sides ?? []) pieces.push({ via: side.via, from: side.secs })
  pieces.forEach((piece, i) => {
    const from = Math.min(piece.from, total)
    const to = Math.min(i + 1 < pieces.length ? pieces[i + 1].from : total, total)
    split[sourceKind(piece.via)] += Math.max(0, to - from)
  })
  return split
}

function minutesWords(seconds: number): string {
  return seconds < 60 ? "under 1 min" : Math.floor(seconds / 60) + " min"
}

// The picture of a split (the same rules as sourceBlend of learnCard.ts, which draws the bar of the item card; a test keeps them equal).
export function splitBlend(split: SourceSplit): { blend: DayLearnBlend; coursera: number; label: string } {
  const { coursera, own, other } = split
  const total = coursera + own + other
  const parts: string[] = []
  if (coursera > 0) parts.push("Coursera " + minutesWords(coursera))
  if (own > 0) parts.push("own " + minutesWords(own))
  if (other > 0) parts.push("other source " + minutesWords(other))
  const label = parts.join(" \u00b7 ")
  if (total <= 0 || coursera <= 0) return { blend: "own", coursera: 0, label }
  if (own + other <= 0) return { blend: "coursera", coursera: 100, label }
  return { blend: "mix", coursera: Math.min(99, Math.max(1, Math.round((coursera / total) * 100))), label }
}

// The sources a session really used, in the order it used them, each once (a piece with no seconds is not a source it used).
function usedSources(learn: DayLearn, activeSeconds: number): (string | null)[] {
  const used: (string | null)[] = []
  const pieces: { via: string | null; from: number }[] = [{ via: learn.via, from: 0 }]
  for (const side of learn.sides ?? []) pieces.push({ via: side.via, from: side.secs })
  pieces.forEach((piece, i) => {
    const from = Math.min(piece.from, activeSeconds)
    const to = Math.min(i + 1 < pieces.length ? pieces[i + 1].from : activeSeconds, activeSeconds)
    if (to > from && !used.includes(piece.via)) used.push(piece.via)
  })
  return used.length === 0 ? [learn.via] : used
}

function viaWords(learn: DayLearn, activeSeconds: number, blendLabel: string): string {
  const used = usedSources(learn, activeSeconds)
  if (used.length > 1) return blendLabel
  const one = used[0]
  if (one === null || one === "own" || one.startsWith("own/")) return "own practice"
  return "via " + (sourceSay(one) ?? (sourceKind(one) === "coursera" ? "Coursera" : "another source"))
}

// What the day screen needs to draw one learn session, or null for a plain timer session (no item, no gate, no source).
// A label that is not a real item or gate id is read as no item. index is the content (the real one when not given).
export function dayLearnOf(learn: DayLearn | null | undefined, activeSeconds: number, index: LearnIndex = LEARN_INDEX): DayBarLearn | null {
  if (learn === null || learn === undefined) return null
  const what = parseWhat(learn.what)
  if (what === null && learn.via === null) return null
  const again = learn.kind === "review" || learn.kind === "redo"
  let subject: SubjectId | null = null
  let subjectName: string | null = null
  let code = DAY_LEARN_NO_SUBJECT
  let title = ""
  let mark: DayLearnMark = "source"
  if (what !== null && what.kind === "item") {
    mark = "item"
    code = what.id
    const at = index.items.get(what.id)
    if (at !== undefined) {
      subject = at.subject
      title = at.item.t
    }
  } else if (what !== null) {
    mark = "gate"
    code = what.tag
    const key = gateRegionKey(what.tag)
    const at = key === null ? undefined : index.regions.get(key)
    if (at !== undefined) {
      subject = at.subject
      title = at.region.task.t
    }
  }
  if (subject !== null) subjectName = index.subjects.find((s) => s.id === subject)?.name ?? null
  const picture = splitBlend(sessionSplit(learn, activeSeconds))
  const via = viaWords(learn, activeSeconds, picture.label)
  const head = mark === "source" ? "No item" : again ? (learn.kind === "redo" ? "Redo of " : "Review of ") + code : code + (title === "" ? "" : " " + title)
  const words = head + " \u00b7 " + via + (again ? " \u00b7 kept out of first-pass minutes" : "")
  const againWord = !again ? null : learn.kind === "redo" ? "Redo" : "Review"
  return {
    mark,
    again,
    subject,
    subjectName,
    code,
    colour: subject === null ? DAY_LEARN_NEUTRAL : SUBJECT_COLOURS[subject],
    blend: picture.blend,
    coursera: picture.coursera,
    label: picture.label,
    words,
    title,
    via,
    againWord,
  }
}
// AB:OVERVIEW.DAYLEARN:END
