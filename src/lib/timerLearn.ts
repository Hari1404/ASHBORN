import { SUBJECT_COLOURS, type SubjectId } from "@/data/learn/subjectColours"
import { findSource, sourceCapOf } from "@/lib/learnSources"
import { PART_SEPARATOR, parseWhat, type LearnKind, type LearnLabel } from "@/lib/learnLabel"
import { LEARN_INDEX, itemStatus, type LearnFacts, type LearnIndex } from "@/lib/learnRules"
import { OPEN_TIER } from "@/lib/learnView"

// AB:TIMER.LEARN:START
// The learn pick of the Pro Timer (Packet C1), as pure functions: no screen, no database call. The screen asks learnChoices which items the person can time now, and the two sides of a choice (the source of the item and "own").
// A choice is one item and the kind its session would have: an item that is started and not done is "first" (the database checks that, learn_check_label); an item that is done is "review". Gates and the source-only pick are not part of C1.
// The label that Start sends is made by labelOf from a choice and the side the person picked (the stored source path). The words of the label line come from learnLabelLine in learnLabel.ts.
// What is tied to the database and the screen: see CONNECTIONS.md C87. The tests are in src/lib/timerLearn.test.ts.

export type LearnChoice = {
  key: string // the item id, a colon and the kind: "PY-5:first"
  id: string // PY-5
  what: string // item:PY-5 (the stored text)
  kind: LearnKind
  title: string
  colour: string // the colour of the subject
  preset: string // the source path the item itself teaches from: its Coursera lesson, or "own"
  tier: number // 1 for all the content there is today (OPEN_TIER); the review list groups by it
  subjectId: SubjectId // where the item sits in the content: the review list groups the finished items by tier, subject and region
  subjectName: string // Python, NumPy, ...
  regionKey: string // python/A (the key is unique over all subjects)
  regionId: string // A (numpy: NP-A)
  regionName: string // Values and variables
}

export const COURSERA_BLUE = "#2563eb"
const SOURCE_GREY = "#6b7280"
export const OWN_PATH = "own"

// The items that can be timed now: the started ones first (kind first, in the order of the content), then the done ones (kind review).
export function learnChoices(facts: LearnFacts, index: LearnIndex = LEARN_INDEX): LearnChoice[] {
  const started: LearnChoice[] = []
  const done: LearnChoice[] = []
  const subjectNames = new Map(index.subjects.map((x) => [x.id, x.name] as const))
  for (const [id, at] of index.items) {
    const status = itemStatus(index, id, facts)
    if (status !== "started" && status !== "done") continue
    const kind: LearnKind = status === "started" ? "first" : "review"
    const choice: LearnChoice = {
      key: id + ":" + kind,
      id,
      what: "item:" + id,
      kind,
      title: at.item.t,
      colour: SUBJECT_COLOURS[at.subject],
      preset: at.item.via?.path ?? OWN_PATH,
      // All the content is Tier 1 until Tier 2 has data (L-59). Then the tier has to come from the content, not from this constant (CONNECTIONS.md C87).
      tier: OPEN_TIER,
      subjectId: at.subject,
      subjectName: subjectNames.get(at.subject) ?? at.subject,
      regionKey: at.regionKey,
      regionId: index.regions.get(at.regionKey)?.region.id ?? at.regionKey,
      regionName: index.regions.get(at.regionKey)?.region.n ?? "",
    }
    ;(kind === "first" ? started : done).push(choice)
  }
  return [...started, ...done]
}

// ---- The review list: the finished items as tier, subject, region, item ----
// The picker shows the finished items one level at a time (a tier, then its subjects, then the regions of a subject, then the items of a region). A level is made only from finished items, so a tier, a subject or a region
// that has nothing finished in it (not started) is never listed. The started items stay a flat list above, they are not part of these groups. All of this is worked out from the choices: no database call, nothing new is stored.
// The keys are the places on the way: the tier number as text, the subject id, the region key ("1", "python", "python/A"). A path is the keys from the top, and it may be shorter than three.
export type ReviewRegion = { key: string; id: string; name: string; choices: LearnChoice[] }
export type ReviewSubject = { key: string; name: string; colour: string; count: number; regions: ReviewRegion[] }
export type ReviewTier = { key: string; name: string; count: number; subjects: ReviewSubject[] }

export function reviewGroups(choices: readonly LearnChoice[]): ReviewTier[] {
  const tiers: ReviewTier[] = []
  for (const choice of choices) {
    if (choice.kind !== "review") continue
    const tierKey = String(choice.tier)
    let tier = tiers.find((t) => t.key === tierKey)
    if (tier === undefined) {
      tier = { key: tierKey, name: "Tier " + choice.tier, count: 0, subjects: [] }
      tiers.push(tier)
    }
    let subject = tier.subjects.find((x) => x.key === choice.subjectId)
    if (subject === undefined) {
      subject = { key: choice.subjectId, name: choice.subjectName, colour: choice.colour, count: 0, regions: [] }
      tier.subjects.push(subject)
    }
    let region = subject.regions.find((r) => r.key === choice.regionKey)
    if (region === undefined) {
      region = { key: choice.regionKey, id: choice.regionId, name: choice.regionName, choices: [] }
      subject.regions.push(region)
    }
    region.choices.push(choice)
    subject.count += 1
    tier.count += 1
  }
  return tiers.sort((a, b) => Number(a.key) - Number(b.key))
}

// Where a path points, checked against the groups as they are NOW: the longest start of the path that still exists. A group can vanish while the list is open (an item undone on another device),
// and then the list falls back to the level above instead of showing a place that is gone. An empty path (or one that matches nothing) is the first screen.
export type ReviewView = { path: string[]; tier: ReviewTier | null; subject: ReviewSubject | null; region: ReviewRegion | null }

export function reviewView(groups: readonly ReviewTier[], path: readonly string[]): ReviewView {
  const tier = groups.find((t) => t.key === path[0]) ?? null
  const subject = tier === null ? null : (tier.subjects.find((x) => x.key === path[1]) ?? null)
  const region = subject === null ? null : (subject.regions.find((r) => r.key === path[2]) ?? null)
  const keys: string[] = []
  if (tier !== null) keys.push(tier.key)
  if (subject !== null) keys.push(subject.key)
  if (region !== null) keys.push(region.key)
  return { path: keys, tier, subject, region }
}

// The place of a choice in the groups (the path the list opens at when this item is the one picked).
export function reviewPlace(choice: LearnChoice): string[] {
  return [String(choice.tier), choice.subjectId, choice.regionKey]
}

// The two sides of a choice, in the order of the switch: the source of the item, then own practice. An item with no source of its own has only "own".
export function sidesOf(choice: LearnChoice): string[] {
  return choice.preset === OWN_PATH ? [OWN_PATH] : [choice.preset, OWN_PATH]
}

// The one word of a side: Own, Coursera, or the title of the source (Pro Git).
export function sideWord(path: string): string {
  if (path === OWN_PATH) return "Own"
  const node = findSource(path)
  if (node === null) return path
  return node.kind === "coursera" ? "Coursera" : node.title
}

// The colour of a side: Coursera blue, the grey or colour of the end cap of another source, and the colour of the subject for own practice.
export function sideColour(path: string, subjectColour: string): string {
  if (path === OWN_PATH) return subjectColour
  const node = findSource(path)
  if (node === null) return SOURCE_GREY
  if (node.kind === "coursera") return COURSERA_BLUE
  return sourceCapOf(path)?.color ?? SOURCE_GREY
}

// The label that Start sends for a choice and the side picked.
export function labelOf(choice: LearnChoice, via: string): LearnLabel {
  return { what: choice.what, via, kind: choice.kind }
}
// ---- The running switch (Packets C2 and C3, CONNECTIONS.md C89 and C90) ----
// While a session runs on an item that has a source of its own, the screen offers the two sides of the item again: the source | Own, and the session may change from one to the other.
// The sides are worked out from the label of the RUNNING session (the item, and the source it started with), never from the picker: the pick is used up at Start.
// The source of the item is its preset; a session that started on another source keeps that one as its first side. An item with no source of its own, a gate, a source-only session and a label with no source have nothing to switch.
export type RunningSwitch = { sides: [string, string]; colour: string }

export function runningSwitch(label: LearnLabel | null, index: LearnIndex = LEARN_INDEX): RunningSwitch | null {
  if (label === null || label.what === null || label.via === null) return null
  const what = parseWhat(label.what)
  if (what === null || what.kind !== "item") return null
  const at = index.items.get(what.id)
  if (!at) return null
  const preset = at.item.via?.path ?? OWN_PATH
  const other = label.via === OWN_PATH ? preset : label.via
  if (other === OWN_PATH) return null
  return { sides: [other, OWN_PATH], colour: SUBJECT_COLOURS[at.subject] }
}

// The time of one side for the line under the buttons and for the stop alert: m:ss, or h:mm:ss from an hour on.
export function sideClock(seconds: number): string {
  const s = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
  const hours = Math.floor(s / 3600)
  const minutes = Math.floor((s % 3600) / 60)
  const rest = s % 60
  const two = (n: number) => (n < 10 ? "0" + n : String(n))
  return hours > 0 ? hours + ":" + two(minutes) + ":" + two(rest) : minutes + ":" + two(rest)
}

// "Coursera 12:04 \u00b7 Own 8:30": every side of the session with its time, in the order the sides first appeared (timerMaths.sideSeconds).
export function splitText(split: Readonly<Record<string, number>>): string {
  return Object.entries(split)
    .map(([path, seconds]) => sideWord(path) + " " + sideClock(seconds))
    .join(PART_SEPARATOR)
}
// AB:TIMER.LEARN:END
