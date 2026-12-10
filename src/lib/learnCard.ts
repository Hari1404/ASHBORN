// AB:LEARN.CARD:START
// What the item card shows (Packet 12B2, DECISIONS_LEARN.md 9b rule 8 and 19d): worked out from the content, never drawn here.
// Pure functions: no screen, no clock, no database. The screen (src/components/LearnItemCard.tsx) only draws what is returned here.
// THE TIME LINE (timeLine): the placeholder range, and in front of it the time that was logged ONLY when that time is known (read from the database, Packet B2). A time that is not known
// (not read yet, the read failed, or a card with no database behind it) says the range alone: "No time logged" is said only when it is true.
// The words of the content mark code with backticks; here they become parts (TextPart of src/lib/learnView.ts), never raw HTML.
//
// THE CHECK AND THE ANSWER (the same way the layout page ASHBORN_Learn_item_card_layout_CP9.html showed them, nothing is rewritten):
//   - a check with no code block is cut into its sentences and drawn as numbered steps (a full stop followed by a capital letter ends a step);
//   - an answer with no code block is cut at its semicolons and drawn as a list;
//   - a check or note that holds a code block (three backticks) or a blank line is drawn as paragraphs and code blocks, never cut;
//   - a text that gives only one piece is one paragraph.
//
// NEEDS FIRST: the needs of the region and of the item (src/data/learn/needs.ts) as chips. Needs of one subject that follow each other
// in the order of its regions and have the same reason and the same strength are ONE chip ("Python A to F"). A HARD need is a lock
// (Packet 12D uses it), a SOFT need is only a hint. Every chip links to the place that is needed.
// THE MOTION: only the number behind the title is worked out here (countUpValue); everything else that moves is css (src/learn.css) and the move from the tile to the card (src/lib/learnTransition.ts).
// See CONNECTIONS.md C78.
import { ITEM_BRIEFS, type BriefSection } from "../data/learn/briefs"
import { SUBJECT_COLOURS, type SubjectId } from "../data/learn/subjectColours"
import { COURSE_LINKS, type AbilityKind, type ReadingKind } from "../data/learn/tier1"
import type { Need } from "../data/learn/needs"
import { LEARN_INDEX, NO_FACTS, SEED_GATE_MINUTES, SEED_ITEM_MINUTES, gateStatus, needsOfItem, type GateStatus, type LearnFacts, type LearnIndex, type SourceSplit } from "./learnRules"
import { findSource } from "./learnSources"
import { loggedText } from "./learnStart"
import { capFirst, gateReason, gateTagMap, inlineParts, plainText, regionLetter, type TextPart } from "./learnView"
import { guideHash } from "./screens"

export type CardBlock =
  | { kind: "p"; parts: TextPart[] }
  | { kind: "steps"; numbered: boolean; items: TextPart[][] }
  | { kind: "code"; text: string }

export type CardNeed = { label: string; why: TextPart[]; hard: boolean; href: string }
export type CardAbility = { kind: AbilityKind; parts: TextPart[] }
// url is the page of the lesson's IBM module or of the course on Coursera (COURSE_LINKS of tier1.ts), or null when the course has none: the course name and the lesson words on the card are one link to it (Hari, 7 Dec: the click did not go to the course; 10 Dec: it must open the lesson's module).
export type CardVia = { course: string; where: string; tags: string[]; path: string; url: string | null }
// kind is what the reading is; a reading that has none is docs.
export const READING_KIND_WORDS: Readonly<Record<ReadingKind, string>> = { video: "Video", notes: "Notes", docs: "Docs", practice: "Practice" }
export type CardReading = { title: string; url: string; note: string; kind: ReadingKind }
export type CardBriefSection = { title: string; parts: TextPart[] }
export type CardBrief = { idea: TextPart[]; sections: CardBriefSection[] }
export type TitleSize = "normal" | "long" | "xl"

export type ItemCard = {
  id: string
  code: string // "PY-13"
  ghost: string // "13": the big outline number behind the title
  title: string // without the backtick marks
  titleSize: TitleSize
  subject: SubjectId
  subjectName: string
  colour: string
  regionKey: string
  crumb: string // "Python \u00b7 region D Loops \u00b7 item 1 of 5"
  position: number // place in the subject, from 1
  total: number // items in the subject
  prev: string | null // the item id before it in its region, or null on the first item of the region
  next: string | null // the item id after it in its region; on the last item the tag of the gate of the region
  nextIsGate: boolean // true on the last item of a region: the arrow leads to the gate
  nextLocked: boolean // true when that gate is still locked: the arrow is drawn greyed, not as a link
  needs: CardNeed[] // empty: nothing to finish first
  learn: TextPart[][]
  ability: CardAbility[]
  via: CardVia | null
  readings: CardReading[]
  check: CardBlock[]
  answer: CardBlock[]
  windows: CardBlock[] | null
  time: string
  brief: CardBrief | null
}

// The words of the card that are not content.
export const CARD_NO_NEEDS = "Nothing to finish first"
export const CARD_NO_VIA = "No Coursera lesson covers this item. Learn it from anywhere, then do the check."
export const CARD_NO_TIME = loggedText(0)

// THE SOURCE BLEND (Packet B2, DECISIONS_LEARN 19q): the first-pass time of an item split by where it came from, drawn as a thin bar under the time line.
// All own work = the subject colour; all Coursera = Coursera blue with a subject-colour outline; a mix = blue for the Coursera share, then the subject colour (and the same outline).
// Another named source counts with the subject colour (the owner's words: "apart from Coursera, on my own"); the words keep it apart. null when the time is not known or nothing is logged.
export type SourceBlend = { kind: "own" | "coursera" | "mix"; coursera: number; label: string }

function minutesWords(seconds: number): string {
  return seconds < 60 ? "under 1 min" : `${Math.floor(seconds / 60)} min`
}

export function sourceBlend(split: SourceSplit | null): SourceBlend | null {
  if (split === null) return null
  const { coursera, own, other } = split
  const total = coursera + own + other
  if (!Number.isFinite(total) || total <= 0) return null
  const parts: string[] = []
  if (coursera > 0) parts.push(`Coursera ${minutesWords(coursera)}`)
  if (own > 0) parts.push(`own ${minutesWords(own)}`)
  if (other > 0) parts.push(`other source ${minutesWords(other)}`)
  const label = parts.join(" \u00b7 ")
  if (coursera <= 0) return { kind: "own", coursera: 0, label }
  if (own + other <= 0) return { kind: "coursera", coursera: 100, label }
  const share = Math.round((coursera / total) * 100)
  return { kind: "mix", coursera: Math.min(99, Math.max(1, share)), label }
}

// The time line of the card. firstPassSeconds is the first-pass time of the item (learnTimeTotals.byItem) when it is KNOWN, and null when it is not: null is not 0.
// Known: "42 min logged \u00b7 about 30 to 78 min", "Under 1 min logged \u00b7 ..." or "No time logged \u00b7 ..." (0). Not known: only "about 30 to 78 min".
export function timeLine(firstPassSeconds: number | null): string {
  const range = `about ${SEED_ITEM_MINUTES.low} to ${SEED_ITEM_MINUTES.high} min`
  return firstPassSeconds === null ? range : `${loggedText(firstPassSeconds)} \u00b7 ${range}`
}

// The ghost number behind the title counts up from 0 to the number of the item over this long (the preview page: 700 ms, slowing at the end).
export const COUNT_UP_MS = 700

// The number the ghost shows after `elapsedMs`: 0 at the start, `n` from COUNT_UP_MS on, and in between an ease-out (fast first, slow at the end). Always a whole number as text.
export function countUpValue(n: number, elapsedMs: number): string {
  const p = Math.min(1, Math.max(0, elapsedMs / COUNT_UP_MS))
  return String(Math.round(n * (1 - Math.pow(1 - p, 3))))
}

// A title longer than 26 characters is drawn smaller, longer than 40 smaller still (the layout page).
export function titleSize(title: string): TitleSize {
  return title.length > 40 ? "xl" : title.length > 26 ? "long" : "normal"
}

// ---- Paragraphs, code blocks, steps ----
// Text with code blocks and blank lines: the pieces between the lines of three backticks are code, the rest is paragraphs.
export function textBlocks(text: string): CardBlock[] {
  const blocks: CardBlock[] = []
  text.split(/```[a-z]*\n?/).forEach((piece, i) => {
    if (i % 2 === 1) {
      const code = piece.replace(/\n+$/, "")
      if (code !== "") blocks.push({ kind: "code", text: code })
      return
    }
    for (const para of piece.trim().split(/\n\s*\n/)) {
      const words = para.replace(/\s*\n\s*/g, " ").trim()
      if (words !== "") blocks.push({ kind: "p", parts: inlineParts(words) })
    }
  })
  return blocks
}

// A check or an answer: steps (numbered or not) when there is no code block and the text gives two pieces or more.
export function stepBlocks(text: string, numbered: boolean): CardBlock[] {
  if (text.includes("```")) return textBlocks(text)
  const pieces = (numbered ? text.replace(/\.\s+(?=[A-Z])/g, ".\u0000").split("\u0000") : text.split(/;\s+/))
    .map((s) => s.trim().replace(/\.$/, ""))
    .filter((s) => s !== "")
  if (pieces.length < 2) return textBlocks(text)
  return [{ kind: "steps", numbered, items: pieces.map((s) => inlineParts(capFirst(s))) }]
}

// ---- Needs first ----
type Chip = { subject: SubjectId; hard: boolean; whyText: string; firstOrder: number; lastOrder: number; first: string; last: string; label: string; href: string }

export function needChips(index: LearnIndex, id: string): CardNeed[] {
  return chipsOfNeeds(index, needsOfItem(index, id))
}

// The same chips for any list of needs (the card of an item and the page of a gate both use it).
export function chipsOfNeeds(index: LearnIndex, needs: readonly Need[]): CardNeed[] {
  const chips: Chip[] = []
  for (const need of needs) {
    if (need.target.kind === "item") {
      const at = index.items.get(need.target.id)
      if (at === undefined) continue
      chips.push({ subject: at.subject, hard: need.hard, whyText: need.why, firstOrder: -1, lastOrder: -1, first: "", last: "", label: need.target.id, href: guideHash(at.subject, need.target.id) })
      continue
    }
    const at = index.regions.get(need.target.key)
    if (at === undefined) continue
    const name = index.subjects.find((s) => s.id === at.subject)?.name ?? at.subject
    const letter = regionLetter(at.region.id)
    const before = chips[chips.length - 1]
    if (before !== undefined && before.firstOrder >= 0 && before.subject === at.subject && before.hard === need.hard && before.whyText === need.why && before.lastOrder + 1 === at.order) {
      before.lastOrder = at.order
      before.last = letter
      before.label = `${name} ${before.first} to ${letter}`
      continue
    }
    chips.push({ subject: at.subject, hard: need.hard, whyText: need.why, firstOrder: at.order, lastOrder: at.order, first: letter, last: letter, label: `${name} ${letter}`, href: guideHash(at.subject) })
  }
  return chips.map((c) => ({ label: c.label, why: inlineParts(c.whyText), hard: c.hard, href: c.href }))
}

// ---- The card ----
// The page a lesson path opens: the longest key of COURSE_LINKS that is the path or a parent of it (an IBM module page before the IBM course page).
export function courseLinkOf(path: string): string | null {
  const keys = Object.keys(COURSE_LINKS)
    .filter((key) => path === key || path.startsWith(key + "/"))
    .sort((a, b) => b.length - a.length)
  return keys.length === 0 ? null : COURSE_LINKS[keys[0]].url
}

function courseTitle(path: string): string {
  const course = path.split("/").slice(0, 2).join("/")
  return findSource(course)?.title ?? "Coursera"
}

// The card of one item, or null when the item is not in that subject.
// facts is used only for the arrow to a gate (greyed while the gate is locked); the time line and the state of Start and Done come with Packets 12D and 12G.
export function itemCard(
  subject: SubjectId,
  id: string,
  index: LearnIndex = LEARN_INDEX,
  facts: LearnFacts = NO_FACTS,
  briefs: Readonly<Record<string, readonly BriefSection[]>> = ITEM_BRIEFS,
): ItemCard | null {
  const at = index.items.get(id)
  if (at === undefined || at.subject !== subject) return null
  const subjectNode = index.subjects.find((s) => s.id === subject)
  const regionAt = index.regions.get(at.regionKey)
  if (subjectNode === undefined || regionAt === undefined) return null
  const region = regionAt.region
  const item = at.item
  const order = index.itemOrder.get(subject) ?? []
  const title = plainText(item.t)
  const brief = briefs[id]
  return {
    id,
    code: id,
    ghost: id.replace(/^\D+-/, ""),
    title,
    titleSize: titleSize(title),
    subject,
    subjectName: subjectNode.name,
    colour: SUBJECT_COLOURS[subject],
    regionKey: at.regionKey,
    crumb: `${subjectNode.name} \u00b7 region ${regionLetter(region.id)} ${region.n} \u00b7 item ${at.place + 1} of ${region.items.length}`,
    position: at.order + 1,
    total: order.length,
    // The arrows stay inside the region (Hari, 29 Nov): the last item leads to the gate of its region, and nothing leads on from the gate.
    prev: at.place > 0 ? (region.items[at.place - 1]?.id ?? null) : null,
    next: at.place + 1 < region.items.length ? (region.items[at.place + 1]?.id ?? null) : (gateTagMap(index).byKey.get(at.regionKey) ?? null),
    nextIsGate: at.place + 1 >= region.items.length,
    nextLocked: at.place + 1 >= region.items.length && gateStatus(index, at.regionKey, facts) === "locked",
    needs: needChips(index, id),
    learn: item.learn.map((line) => inlineParts(line)),
    ability: item.ab.map(([kind, text]) => ({ kind, parts: inlineParts(text) })),
    via: item.via === undefined ? null : { course: courseTitle(item.via.path), where: item.via.where, tags: [...item.via.tags], path: item.via.path, url: courseLinkOf(item.via.path) },
    readings: (item.src ?? []).map((r) => ({ title: r.title, url: r.url, note: r.note, kind: r.kind ?? "docs" })),
    check: stepBlocks(item.c, true),
    answer: stepBlocks(item.a, false),
    windows: item.o === undefined || item.o === "" ? null : textBlocks(item.o),
    time: timeLine(null), // the time that was logged is not part of the content: the screen that knows it (LearnScreen) hands it to the card, which then draws timeLine(seconds)
    brief:
      brief === undefined || brief.length === 0
        ? null
        : { idea: inlineParts(capFirst(region.idea)), sections: brief.map((section) => ({ title: section.t, parts: inlineParts(section.x) })) },
  }
}
// ---- The gate page (Packet 12G1 made the empty page; Packet D fills it, DECISIONS_LEARN.md 19u) ----
// A gate has its tile in the grid of its region and its own tag (PYG-1). Its page shows the region task (the task, the answer that stays hidden until it is opened), what the task USES (chips: words, or the
// items of NumPy and pandas, which are links), what the NEXT region needs (chips, jump links) and, at the foot, the time and the Pass button. A gate has no end time and no time rules (19o).
export type CardUse = { label: string; parts: TextPart[]; href: string | null } // href: the item, when the word is an item id (NumPy and pandas name items); null for a plain word
export type GateNext = { words: string; href: string | null } // "Region B \u00b7 Text" and the link to its first item; null at the last gate of a subject
export type GateCard = {
  id: string // the gate tag, PYG-1
  code: string
  ghost: string // the place of the region in its subject, from 1
  title: string // the title of the region task
  titleSize: TitleSize
  subject: SubjectId
  subjectName: string
  colour: string
  regionKey: string
  crumb: string
  regionName: string // the name of the region, "Numbers on a computer"
  prev: string | null // the last item of the region
  uses: CardUse[] // what the task uses
  task: CardBlock[] // the task, as numbered steps or paragraphs (like the check of an item)
  answer: CardBlock[] // the answer, hidden until it is opened
  status: GateStatus // locked, open or passed (learnRules.gateStatus)
  reason: string | null // why it is locked ("Finish PY-1 to PY-5 first"), null when it is not
  passedDay: string | null // the local day it was passed
  next: GateNext // the region after this gate
  needsNext: CardNeed[] // what the next region needs besides what the order already gives; empty: nothing more
  time: string // the time line of a gate with the time not known
}

// The words of the gate page that are not content.
export const GATE_NO_NEEDS = "Nothing more to finish first"
export const GATE_LAST = "Nothing comes after this gate"
const ID_SHAPE = /^[A-Z]{2}-\d+$/
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// "variables, arithmetic, `input`" -> three words. A comma or a semicolon that is inside backticks does not cut.
export function splitUses(text: string): string[] {
  const out: string[] = []
  let cur = ""
  let code = false
  for (const ch of text) {
    if (ch === "`") code = !code
    if (!code && (ch === "," || ch === ";")) {
      if (cur.trim() !== "") out.push(cur.trim())
      cur = ""
      continue
    }
    cur += ch
  }
  if (cur.trim() !== "") out.push(cur.trim())
  return out
}

// "2026-12-02" -> "2 Dec 2026"; anything else comes back as it was.
export function dayWords(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  const month = m === null ? undefined : MONTHS[Number(m[2]) - 1]
  return m === null || month === undefined ? day : `${Number(m[3])} ${month} ${m[1]}`
}

// The time line of a gate: the time that was logged ONLY when it is known, then the placeholder range of a gate (60 to 120 min). Not known = the range alone (the same rule as timeLine).
export function gateTimeLine(seconds: number | null): string {
  const range = `about ${SEED_GATE_MINUTES.low} to ${SEED_GATE_MINUTES.high} min`
  return seconds === null ? range : `${loggedText(seconds)} \u00b7 ${range}`
}

// The time line of a gate that has its own document (Packet F1, DECISIONS_LEARN.md 19w): the seed of that gate's own text (an estimate nobody has timed) in place of the range of 60 to 120 minutes; the logged time comes first when it is known, as in gateTimeLine.
export function gateSeedTimeLine(seconds: number | null, seedMinutes: number): string {
  const seed = `about ${seedMinutes} min`
  return seconds === null ? seed : `${loggedText(seconds)} \u00b7 ${seed}`
}

// What the next region needs that the order does not already give: a need whose target is in the same subject at or before this region is dropped (it is met when you are here).
function needsNextOf(index: LearnIndex, key: string): { next: GateNext; needs: Need[] } {
  const at = index.regions.get(key)
  if (at === undefined) return { next: { words: GATE_LAST, href: null }, needs: [] }
  const order = index.regionOrder.get(at.subject) ?? []
  const nextKey = order[at.order + 1]
  const nextAt = nextKey === undefined ? undefined : index.regions.get(nextKey)
  if (nextKey === undefined || nextAt === undefined) return { next: { words: GATE_LAST, href: null }, needs: [] }
  const lastItem = index.items.get(at.itemIds[at.itemIds.length - 1] ?? "")
  const keep = (need: Need): boolean => {
    if (need.target.kind === "region") {
      const target = index.regions.get(need.target.key)
      return target === undefined || target.subject !== at.subject || target.order > at.order
    }
    const target = index.items.get(need.target.id)
    return target === undefined || target.subject !== at.subject || (lastItem !== undefined && target.order > lastItem.order)
  }
  const first = nextAt.itemIds[0]
  return {
    next: { words: `Region ${regionLetter(nextAt.region.id)} \u00b7 ${nextAt.region.n}`, href: first === undefined ? null : guideHash(nextAt.subject, first) },
    needs: (index.regionNeeds[nextKey] ?? []).filter(keep),
  }
}

// The page of one gate, or null when the tag is not a gate of that subject. facts: the status of the gate and why it is locked.
export function gateCard(subject: SubjectId, tag: string, index: LearnIndex = LEARN_INDEX, facts: LearnFacts = NO_FACTS): GateCard | null {
  const key = gateTagMap(index).byTag.get(tag)
  const at = key === undefined ? undefined : index.regions.get(key)
  const subjectNode = index.subjects.find((s) => s.id === subject)
  if (at === undefined || subjectNode === undefined || at.subject !== subject) return null
  const title = plainText(at.region.task.t)
  const next = needsNextOf(index, at.region.key)
  return {
    id: tag,
    code: tag,
    ghost: String(at.order + 1),
    title,
    titleSize: titleSize(title),
    subject,
    subjectName: subjectNode.name,
    colour: SUBJECT_COLOURS[subject],
    regionKey: at.region.key,
    crumb: `${subjectNode.name} \u00b7 region ${regionLetter(at.region.id)} ${at.region.n} \u00b7 gate`,
    regionName: at.region.n,
    prev: at.itemIds[at.itemIds.length - 1] ?? null,
    uses: splitUses(at.region.task.u).map((word) => {
      const item = ID_SHAPE.test(word) ? index.items.get(word) : undefined
      return { label: word, parts: inlineParts(word), href: item === undefined ? null : guideHash(item.subject, word) }
    }),
    task: stepBlocks(at.region.task.k, true),
    answer: stepBlocks(at.region.task.a, false),
    status: gateStatus(index, at.region.key, facts),
    reason: gateReason(index, at.region.key, facts),
    passedDay: facts.regions[at.region.key]?.gatePassedDay ?? null,
    next: next.next,
    needsNext: chipsOfNeeds(index, next.needs),
    time: gateTimeLine(null),
  }
}

// THE PASS BUTTON (DECISIONS_LEARN.md 19u). Four modes: locked (the items are not done), closed (open, but the answer has not been opened yet in this view), ready (hold 1.5 seconds to pass), passed (final).
// It never says anything the database has not said: passed comes only from the facts.
export type GateButtonMode = "locked" | "closed" | "ready" | "passed"
export type GateButtonStep = { mode: GateButtonMode; label: string; line: string }

export function gateButton(status: GateStatus, reason: string | null, passedDay: string | null, answerSeen: boolean): GateButtonStep {
  if (status === "passed") return { mode: "passed", label: "Gate passed", line: passedDay === null ? "A passed gate cannot be taken back" : `Passed on ${dayWords(passedDay)}` }
  if (status === "locked") return { mode: "locked", label: "Locked", line: reason ?? "Finish the items first" }
  if (!answerSeen) return { mode: "closed", label: "Pass this gate", line: "Open the answer first" }
  return { mode: "ready", label: "Pass this gate", line: "Hold to pass. A passed gate cannot be taken back" }
}
// AB:LEARN.CARD:END
