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
import type { AbilityKind } from "../data/learn/tier1"
import { LEARN_INDEX, NO_FACTS, SEED_ITEM_MINUTES, gateStatus, needsOfItem, type LearnFacts, type LearnIndex, type SourceSplit } from "./learnRules"
import { findSource } from "./learnSources"
import { loggedText } from "./learnStart"
import { capFirst, gateTagMap, inlineParts, plainText, regionLetter, type TextPart } from "./learnView"
import { guideHash } from "./screens"

export type CardBlock =
  | { kind: "p"; parts: TextPart[] }
  | { kind: "steps"; numbered: boolean; items: TextPart[][] }
  | { kind: "code"; text: string }

export type CardNeed = { label: string; why: TextPart[]; hard: boolean; href: string }
export type CardAbility = { kind: AbilityKind; parts: TextPart[] }
export type CardVia = { course: string; where: string; tags: string[]; path: string }
export type CardReading = { title: string; url: string; note: string }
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
  const chips: Chip[] = []
  for (const need of needsOfItem(index, id)) {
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
    via: item.via === undefined ? null : { course: courseTitle(item.via.path), where: item.via.where, tags: [...item.via.tags], path: item.via.path },
    readings: (item.src ?? []).map((r) => ({ title: r.title, url: r.url, note: r.note })),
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
// ---- The gate page (Packet 12G1) ----
// The gate has its tile in the grid of its region and its own tag (PYG-1). Its page is EMPTY on purpose: what a gate page shows is planned later. It only says which gate it is.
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
  prev: string | null // the last item of the region
}

// The page of one gate, or null when the tag is not a gate of that subject.
export function gateCard(subject: SubjectId, tag: string, index: LearnIndex = LEARN_INDEX): GateCard | null {
  const key = gateTagMap(index).byTag.get(tag)
  const at = key === undefined ? undefined : index.regions.get(key)
  const subjectNode = index.subjects.find((s) => s.id === subject)
  if (at === undefined || subjectNode === undefined || at.subject !== subject) return null
  const title = plainText(at.region.task.t)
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
    prev: at.itemIds[at.itemIds.length - 1] ?? null,
  }
}
// AB:LEARN.CARD:END
