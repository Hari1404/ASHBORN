// AB:LEARN.VIEW:START
// What the Learn screen shows, worked out from the content and the facts (Packet 12B, DECISIONS_LEARN.md sections 13 and 16).
// Pure functions: no screen, no clock, no database. The screen (src/components/LearnScreen.tsx) only draws what is returned here.
// Read only for now: the facts are NO_FACTS until the database arrives (12C, 12D), so every count is 0 / n and no tile is done.
// Every function takes the index and the facts as arguments (the real ones by default), so the tests can use small content.
// The address words come from src/lib/screens.ts (parseAddress). Here they are matched against the content (resolveGuideAddress).
// See CONNECTIONS.md C74.
import type { SubjectId } from "../data/learn/subjectColours"
import { SUBJECT_COLOURS } from "../data/learn/subjectColours"
import type { GuideAddress } from "./screens"
import { guideHash } from "./screens"
import { LEARN_INDEX, NO_FACTS, gateStatus, regionDays, subjectProgress, type GateStatus, type LearnFacts, type LearnIndex, type RegionDaysTone } from "./learnRules"

// ---- The tiers ----
// Six tiers. Only Tier 1 has content and is open. The others are closed on purpose: they open "only when you say so".
export const TIER_COUNT = 6
export const OPEN_TIER = 1

export function tierClosedMessage(n: number): string {
  return `Tier ${n} is closed. It opens only when you say so.`
}

export type TierTab = {
  n: number
  open: boolean
  label: string // "Tier 1"
  count: string // "0 / 147" for the open tier, "not started" for a closed one
  progress: number // 0 to 1; always 0 for a closed tier
  finished: boolean
}

export function tierTabs(index: LearnIndex = LEARN_INDEX, facts: LearnFacts = NO_FACTS): TierTab[] {
  let done = 0
  let total = 0
  for (const s of index.subjects) {
    const p = subjectProgress(index, s.id, facts)
    done += p.done
    total += p.total
  }
  const tabs: TierTab[] = []
  for (let n = 1; n <= TIER_COUNT; n += 1) {
    if (n === OPEN_TIER) {
      tabs.push({
        n,
        open: true,
        label: `Tier ${n}`,
        count: `${done} / ${total}`,
        progress: total === 0 ? 0 : done / total,
        finished: total > 0 && done === total,
      })
    } else {
      tabs.push({ n, open: false, label: `Tier ${n}`, count: "not started", progress: 0, finished: false })
    }
  }
  return tabs
}

// ---- Words in the content ----
// The content marks code with backticks. The screen shows it in a code font, never as raw HTML.
export type TextPart = { text: string; code: boolean }

export function inlineParts(text: string): TextPart[] {
  const parts: TextPart[] = []
  const pieces = text.split("`")
  pieces.forEach((piece, i) => {
    // An odd number of backticks leaves the last piece without its closing mark: it stays plain text.
    const code = i % 2 === 1 && i < pieces.length - 1
    const shown = code ? piece : i % 2 === 1 ? "`" + piece : piece
    if (shown === "") return
    const last = parts[parts.length - 1]
    if (last !== undefined && last.code === code) last.text += shown
    else parts.push({ text: shown, code })
  })
  return parts
}

// The same text without the backtick marks (a tile title, an aria-label).
export function plainText(text: string): string {
  return text.replace(/`/g, "")
}

export function capFirst(text: string): string {
  return text === "" ? text : text.charAt(0).toUpperCase() + text.slice(1)
}

// The letter of a region as it is shown: "NP-A" and "PD-F" show "F" and "A", "TA" shows "A", "D" stays "D".
export function regionLetter(id: string): string {
  const noPrefix = id.replace(/^[A-Z]{2}-/, "")
  return noPrefix.replace(/^T(?=[A-Z]$)/, "")
}

// ---- The hub: one tile per subject ----
export type HubTile = {
  id: SubjectId
  code: string
  name: string
  colour: string
  done: number
  total: number
  regions: number
  finished: boolean
  progress: number // 0 to 1
  line: string // "0 / 21 finished, 11 regions" as two parts, see lineDone and lineRegions
  lineDone: string // "0 / 21 finished" or "Finished"
  lineRegions: string // "11 regions"
}

function regionsText(n: number): string {
  return n === 1 ? "1 region" : `${n} regions`
}

export function hubTiles(index: LearnIndex = LEARN_INDEX, facts: LearnFacts = NO_FACTS): HubTile[] {
  return index.subjects.map((s) => {
    const p = subjectProgress(index, s.id, facts)
    const finished = p.total > 0 && p.done === p.total
    const lineDone = finished ? "Finished" : `${p.done} / ${p.total} finished`
    const lineRegions = regionsText(s.regions.length)
    return {
      id: s.id,
      code: s.code,
      name: s.name,
      colour: SUBJECT_COLOURS[s.id],
      done: p.done,
      total: p.total,
      regions: s.regions.length,
      finished,
      progress: p.total === 0 ? 0 : p.done / p.total,
      line: `${lineDone} \u00b7 ${lineRegions}`,
      lineDone,
      lineRegions,
    }
  })
}

// ---- The subject view: regions, each with its item tiles ----
export type ItemTile = { id: string; code: string; title: string; done: boolean }

// ---- The gate tags (Packet 12G1) ----
// The gate of a region has its own tag: the prefix of the items of the subject, a G, a dash and the place of the region in its subject, from 1 (PYG-1 is the gate of python/A). The tags are worked out from the content and the frozen list FROZEN_GATE_TAGS (src/data/learn/frozenIds.ts) says they never change.
export type GateTile = { tag: string; title: string; status: GateStatus; reason: string | null; href: string } // reason: why it is locked, null when it is not
export type GateTags = { byTag: ReadonlyMap<string, string>; byKey: ReadonlyMap<string, string> }

const GATE_TAGS = new WeakMap<LearnIndex, GateTags>()

export function gateTagMap(index: LearnIndex = LEARN_INDEX): GateTags {
  const cached = GATE_TAGS.get(index)
  if (cached !== undefined) return cached
  const byTag = new Map<string, string>()
  const byKey = new Map<string, string>()
  for (const at of index.regions.values()) {
    const first = at.itemIds[0]
    if (first === undefined) continue
    const tag = `${first.replace(/-\d+$/, "")}G-${at.order + 1}`
    byTag.set(tag, at.region.key)
    byKey.set(at.region.key, tag)
  }
  const made: GateTags = { byTag, byKey }
  GATE_TAGS.set(index, made)
  return made
}

// Why a gate is locked, in words: the items still to finish, from the first one that is not done to the last one of the region ("Finish PY-1 to PY-5 first", "Finish PY-5 first"). null when the gate is not locked (open or passed).
export function gateReason(index: LearnIndex, key: string, facts: LearnFacts = NO_FACTS): string | null {
  if (gateStatus(index, key, facts) !== "locked") return null
  const at = index.regions.get(key)
  if (at === undefined) return null
  const first = at.itemIds.find((id) => facts.items[id]?.doneDay == null)
  const last = at.itemIds[at.itemIds.length - 1]
  if (first === undefined || last === undefined) return null
  return first === last ? `Finish ${last} first` : `Finish ${first} to ${last} first`
}

// The place of an item, or of a gate (just after the last item of its region), in the order of the subject. Only used to tell a step forward from a step back.
export function guideOrder(index: LearnIndex, id: string): number {
  const item = index.items.get(id)
  if (item !== undefined) return item.order
  const key = gateTagMap(index).byTag.get(id)
  const at = key === undefined ? undefined : index.regions.get(key)
  const last = at === undefined ? undefined : at.itemIds[at.itemIds.length - 1]
  return (last === undefined ? 0 : (index.items.get(last)?.order ?? 0)) + 0.5
}

// The days tag in the heading of a region: the word, how the word is drawn (running: the colour of the subject, flicker 1 to 8 when there is one;
// late: red; done: green; aside: the gate was set aside, the count stopped) and the flicker level (null when there is none).
export type DaysTag = { text: string; tone: RegionDaysTone; flick: number | null }

export function daysText(days: number, tone: RegionDaysTone): string {
  if (days === 1) return tone === "running" ? "Just started" : "1 day"
  return `${days} days`
}

export type RegionSection = {
  key: string
  letter: string // "A"
  heading: string // "Region A \u00b7 Values and variables"
  name: string
  idea: TextPart[] // the idea line, first letter capital, code marked
  done: number
  total: number
  finished: boolean
  progress: number // 0 to 1
  count: string // "0 / 5 finished" or "Region finished \u2726"
  days: DaysTag | null // the days spent in the region (DECISIONS_LEARN.md 19ae); null for a region that was never started or when today is not known
  items: ItemTile[]
  gate: GateTile // the tile after the last item
}

export type SubjectView = {
  id: SubjectId
  code: string
  name: string
  colour: string
  done: number
  total: number
  regions: RegionSection[]
}

export function subjectView(subject: SubjectId, index: LearnIndex = LEARN_INDEX, facts: LearnFacts = NO_FACTS, today: string | null = null): SubjectView | null {
  const s = index.subjects.find((x) => x.id === subject)
  if (s === undefined) return null
  let done = 0
  let total = 0
  const regions: RegionSection[] = s.regions.map((r) => {
    const items: ItemTile[] = r.items.map((item) => ({
      id: item.id,
      code: item.id,
      title: plainText(item.t),
      done: facts.items[item.id]?.doneDay != null,
    }))
    const regionDone = items.filter((i) => i.done).length
    const finished = items.length > 0 && regionDone === items.length
    done += regionDone
    total += items.length
    const letter = regionLetter(r.id)
    const tag = gateTagMap(index).byKey.get(r.key) ?? ""
    const spent = regionDays(index, r.key, facts, today)
    return {
      key: r.key,
      letter,
      heading: `Region ${letter} \u00b7 ${r.n}`,
      name: r.n,
      idea: inlineParts(capFirst(r.idea)),
      done: regionDone,
      total: items.length,
      finished,
      progress: items.length === 0 ? 0 : regionDone / items.length,
      count: finished ? "Region finished \u2726" : `${regionDone} / ${items.length} finished`,
      days: spent === null ? null : { text: daysText(spent.days, spent.tone), tone: spent.tone, flick: spent.flick },
      items,
      gate: {
        tag: tag,
        title: plainText(r.task.t),
        status: gateStatus(index, r.key, facts),
        reason: gateReason(index, r.key, facts),
        href: guideHash(s.id, tag),
      },
    }
  })
  return { id: s.id, code: s.code, name: s.name, colour: SUBJECT_COLOURS[s.id], done, total, regions }
}

// ---- The page address: which place of the Guide to open ----
export type ResolvedGuide =
  | { view: "hub"; hash: string; notice: string | null }
  | { view: "subject"; subject: SubjectId; item: string | null; hash: string; notice: string | null }

const NOTICE_WORD_MAX = 24

function shortWord(word: string): string {
  return word.length > NOTICE_WORD_MAX ? word.slice(0, NOTICE_WORD_MAX) + "..." : word
}

// Reads the words of the address (already split by parseAddress) against the content. It never throws and is lenient
// with letters: "Python" and "python" are the subject python, "py-14" is the item PY-14.
// A subject that does not exist opens the hub, an item that does not exist (or is not in that subject) opens the
// subject, each with a one line notice. hash is the address in its exact form, for replacing a loose one.
export function resolveGuideAddress(address: GuideAddress, index: LearnIndex = LEARN_INDEX): ResolvedGuide {
  if (address.subject === null) return { view: "hub", hash: guideHash(), notice: null }
  const wanted = address.subject.toLowerCase()
  const subject = index.subjects.find((s) => s.id === wanted)
  if (subject === undefined) {
    return { view: "hub", hash: guideHash(), notice: `There is no subject "${shortWord(address.subject)}". These are the subjects.` }
  }
  if (address.item === null) {
    return { view: "subject", subject: subject.id, item: null, hash: guideHash(subject.id), notice: null }
  }
  const id = address.item.toUpperCase()
  const found = index.items.get(id)
  const gateKey = gateTagMap(index).byTag.get(id)
  if (found === undefined && gateKey !== undefined && index.regions.get(gateKey)?.subject === subject.id) {
    return { view: "subject", subject: subject.id, item: id, hash: guideHash(subject.id, id), notice: null }
  }
  if (found === undefined || found.subject !== subject.id) {
    return {
      view: "subject",
      subject: subject.id,
      item: null,
      hash: guideHash(subject.id),
      notice: `There is no item "${shortWord(address.item)}" in ${subject.name}.`,
    }
  }
  return { view: "subject", subject: subject.id, item: id, hash: guideHash(subject.id, id), notice: null }
}
// AB:LEARN.VIEW:END
