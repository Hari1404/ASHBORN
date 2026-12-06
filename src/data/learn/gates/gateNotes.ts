// AB:LEARN.GATE-NOTES:START
// The notes in the margin of the constraints of a hard gate (Packet F3e, DECISIONS_LEARN.md 19z). The owner's file Python_gates_PYG-1_to_PYG-11.html writes a short note beside the constraints of gates 2 and 4 to 8 (a handwritten line, a stamp, a label, a gutter comment). The words, the tilts and the order are copied from that file, nothing was rewritten.
// A note belongs to the constraint whose first bold words START with its lead (the file finds it the same way: the text of the first bold piece of the item begins with the lead). The notes of one gate stand in the numbered lists of Step 2 only. A test (gateNotes.test.ts) reads every gate document and says that every lead finds exactly one constraint and that no constraint finds two notes.
// look says how the notes of that gate are drawn (the sheet of the gate, gateThemeN.css, draws them; the stamps of gate 4 also need one small filter, which LearnGateReading.tsx draws). tilt is the turn in degrees of the note (the file gives none for gate 8).
// The text is plain ASCII: every other character is written as a \u escape.
import type { Inline } from "./gateDoc"

export type NoteLook = "hand" | "stamp" | "tape" | "chip" | "tag" | "comment"
export type GateNote = { lead: string; text: string; tilt?: number }
export type GateNoteSet = { look: NoteLook; notes: readonly GateNote[] }

export const GATE_NOTES: Readonly<Record<string, GateNoteSet>> = {
  "PYG-2": {
    look: "hand",
    notes: [
      { lead: "One line in", text: "no prompt text!", tilt: -3 },
      { lead: "The code", text: "always CAPITALS", tilt: 2 },
      { lead: "The fee", text: "commas, 2 decimals", tilt: -2 },
      { lead: "The roll line", text: "count every column", tilt: 3 },
      { lead: "Check the width", text: "must say 40. always.", tilt: -2 },
      { lead: "Plan first", text: "pencil first, code later", tilt: 2 },
    ],
  },
  "PYG-4": {
    look: "stamp",
    notes: [
      { lead: "Two lines", text: "2 LINES", tilt: -3 },
      { lead: "One loop", text: "ONE LOOP", tilt: 2 },
      { lead: "Run the machines", text: "DON'T CALCULATE", tilt: -2 },
      { lead: "The trace", text: "TRACE", tilt: 3 },
      { lead: "The facts about", text: "FACTS", tilt: -2 },
      { lead: "The same about", text: "SAME FACTS", tilt: 3 },
      { lead: "A check on", text: "SELF-CHECK", tilt: -3 },
      { lead: "The promise", text: "PROMISE", tilt: 2 },
      { lead: "Plan first", text: "PREDICT", tilt: -2 },
    ],
  },
  "PYG-5": {
    look: "tape",
    notes: [
      { lead: "Five functions", text: "5 DEFS", tilt: -2 },
      { lead: "Leap years", text: "is_leap()", tilt: 2 },
      { lead: "The weekday", text: "weekday()", tilt: -3 },
      { lead: "month_block", text: "RETURN, NOT PRINT", tilt: 3 },
      { lead: "The layout", text: "8 \u00d7 20", tilt: -2 },
      { lead: "The first weekday", text: "week_start=", tilt: 2 },
      { lead: "The tally", text: "MAIN ONLY", tilt: -3 },
      { lead: "The output", text: "35 LINES", tilt: 2 },
      { lead: "Plan first", text: "PREDICT", tilt: -2 },
    ],
  },
  "PYG-6": {
    look: "chip",
    notes: [
      { lead: "Lists and tuples", text: "LISTS ONLY", tilt: -3 },
      { lead: "record(", text: "record()", tilt: 2 },
      { lead: "table(", text: "table()", tilt: -2 },
      { lead: "The rules of the league", text: "3 \u00b7 1 \u00b7 0", tilt: 3 },
      { lead: "report(", text: "report()", tilt: -3 },
      { lead: "totals_ok(", text: "totals_ok()", tilt: 2 },
      { lead: "The output", text: "20 LINES", tilt: -2 },
      { lead: "Plan first", text: "PREDICT", tilt: 3 },
    ],
  },
  "PYG-7": {
    look: "tag",
    notes: [
      { lead: "Dictionaries, sets", text: "DICTS \u00b7 SETS", tilt: -3 },
      { lead: "fill(", text: "fill() \u00b7 NEW DICT", tilt: 2 },
      { lead: "groups(", text: "SET MATH", tilt: -2 },
      { lead: "report(", text: "report()", tilt: 3 },
      { lead: "balanced(", text: "balanced()", tilt: -3 },
      { lead: "The output", text: "20 LINES", tilt: 2 },
      { lead: "Two things pull", text: "TUG OF WAR", tilt: -2 },
      { lead: "Plan first", text: "PREDICT", tilt: 3 },
    ],
  },
  "PYG-8": {
    look: "comment",
    notes: [
      { lead: "What you may change", text: "# EDIT INSIDE ONLY" },
      { lead: "Predict first", text: "# PAPER FIRST" },
      { lead: "Three asserts", text: "# 3 ASSERTS" },
      { lead: "Fix one bug", text: "# FIX \u00b7 RUN \u00b7 LOG" },
      { lead: "The output", text: "# 10 LINES" },
      { lead: "The -O experiment", text: "# python -O" },
    ],
  },
}

// The gates whose numbered constraints WAKE when they are first seen (the number, the line to the next number and the note start; Packet F3e). Only these gates ever watch a list, and only the numbered lists of their Step 2: the other gates (1, 9, 10, 11), the short task of Step 1 and the whole answer carry no observer, so a long page does no work per element (rule D of the handoff, src/lib/learnGateLazy.test.ts). Gate 3 has no notes but its numbers and lines still wake.
export const STEP_ANIMATION_GATES: ReadonlySet<string> = new Set(["PYG-2", "PYG-3", "PYG-4", "PYG-5", "PYG-6", "PYG-7", "PYG-8"])

// The plain text of a list of pieces (code and bold and italic words included).
export function plainText(x: readonly Inline[]): string {
  let out = ""
  for (const part of x) {
    if (typeof part === "string") out += part
    else if ("c" in part) out += part.c
    else if ("b" in part) out += plainText(part.b)
    else out += plainText(part.i)
  }
  return out
}

// The first bold words of a list item (its lead-in), or "" when the item has none.
export function leadInOf(x: readonly Inline[]): string {
  for (const part of x) {
    if (typeof part !== "string" && "b" in part) return plainText(part.b)
  }
  return ""
}

// The note of a list item, or undefined. The first note whose lead the lead-in starts with.
export function noteFor(set: GateNoteSet | undefined, x: readonly Inline[]): GateNote | undefined {
  if (set === undefined) return undefined
  const lead = leadInOf(x)
  if (lead === "") return undefined
  return set.notes.find((n) => lead.startsWith(n.lead))
}
// AB:LEARN.GATE-NOTES:END
