// AB:LEARN.GATE-DATA:START
// The shape of one hard gate (Packet F1, DECISIONS_LEARN.md 19w). One JSON file per gate sits next to this file (PYG-1.json ... PYG-11.json). They are WRITTEN by tools/gate_md_to_json.py from the gate sources in tools/gate_src; nobody edits a JSON file by hand, and the check `python tools/gate_md_to_json.py --check` says when one differs from its source.
// Only the two parts the learner sees are in the files: the gate itself and the answer. The notes for the owner never reach them (a test reads every file for that).
// The words are plain data, never HTML: a piece of code is {c}, bold is {b}, italic is {i}; a table cell, a list item and a heading are lists of those. A list item may hold more blocks after its first paragraph (a nested list, a code block).
// The files are loaded one at a time, only when a gate page is opened (src/lib/learnGateDoc.ts): nothing here is imported by the main bundle or by the Learn chunk.
export type Inline = string | { c: string } | { b: Inline[] } | { i: Inline[] }

export type ListItem = { x: Inline[]; more?: Block[] }

export type Block =
  | { t: "p"; x: Inline[] }
  | { t: "lead"; x: Inline[] } // a paragraph that opens with a bold label
  | { t: "h"; lvl: 3 | 4; x: Inline[] } // a small heading (a bold label standing alone)
  | { t: "ul"; li: ListItem[] }
  | { t: "ol"; li: ListItem[]; start?: number }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] }
  | { t: "code"; lang: "python" | "text" | "sh"; x: string }

// One row of "Pulls in": the items of another region that the gate leans on, and what it uses them for.
export type GatePull = { from: string; items: string[]; usedFor: Inline[] }

export type GateDoc = {
  tag: string // PYG-8
  region: string // python/H
  title: string // the title of the hard gate (the title of the old task is a different thing: it stays in tier1.ts)
  seedMinutes: number // an estimate nobody has timed
  uses: string[] // item ids, PY-31 ...
  pulls: GatePull[] // empty: the gate pulls in nothing
  step1: Block[] // today's task, word for word (a test compares it with tier1.ts)
  step2: { title: string; blocks: Block[] }
  answer: Block[] // hidden until opened
}
// AB:LEARN.GATE-DATA:END
