import { DAY_LEARN_NO_SUBJECT } from "@/lib/dayLearn"
import { conditionFromMinutes, dayPaletteOf, type ConditionCutoffs, type OverviewCondition, type OverviewDayPalette } from "@/lib/overviewCondition"
import { buildDayView } from "@/lib/overviewDay"
import { formatSpan } from "@/lib/overviewHud"
import type { DayScore, DaySession } from "@/lib/timerApi"

// AB:OVERVIEW.HOME:START
// The plain values and functions behind the glass panel of the Overview (OverviewHome.tsx, CONNECTIONS.md C108): "Today by task" (one pill for each task, as wide as its time) and, on a laptop, "Sessions today". No screen, no database and no sound here.
// Nothing is worked out twice: the sessions are laid out by buildDayView (the day model of the whole day screen, C62), so the times of the rows and the labels of the tasks are the ones that screen shows. Only the grouping into tasks is repeated here, with the same keys as the tag bar of that screen (a learn session is grouped by its subject, a timer session by its tag, never together), because the tag bar has no colour. A test keeps the two the same.

// What the screen asks the database for: the day score (the same call as the HUD) and the saved sessions of the day.
export type HomeReading = { score: DayScore; sessions: DaySession[] }

// One task of the day. seconds are the active seconds of its sessions; share is a whole percent and the shares of all tasks add up to 100.
export type HomeTask = { key: string; label: string; seconds: number; span: string; share: number; shareText: string; colour: string }
// One saved session as a row: the clock times ("07:00\u201307:52"), its name (the code and title of a learn item, or the tag), its time and the colour of its task.
export type HomeSession = { id: string; clock: string; name: string; span: string; colour: string }
export type HomeModel = { condition: OverviewCondition; accent: string; tasks: HomeTask[]; sessions: HomeSession[] }

// A colour moved towards another by a part from 0 to 1, both as #rrggbb. The channels are rounded once, at the end.
export function mixHex(from: string, to: string, part: number): string {
  const read = (hex: string): number[] => {
    const hit = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(hex)
    if (hit === null) throw new Error("BAD_COLOUR: " + hex)
    return [hit[1], hit[2], hit[3]].map((pair) => parseInt(pair, 16))
  }
  const a = read(from)
  const b = read(to)
  const p = Number.isFinite(part) ? Math.min(1, Math.max(0, part)) : 0
  return "#" + a.map((channel, i) => Math.round(channel + (b[i] - channel) * p).toString(16).padStart(2, "0")).join("")
}

// The colour of the n-th timer task of the day (n from 0, in the order the tasks first appear in the day, so a task keeps its colour while the day goes on): the four colours of the condition, then the same four darker, round after round. A learn task does not use this: it has the colour of its subject.
export function taskColour(palette: OverviewDayPalette, n: number): string {
  const base = [palette.qualities.deep, palette.qualities.solid, palette.qualities.meh, palette.qualities.flow]
  const round = Math.floor(Math.max(0, n) / base.length)
  const colour = base[Math.max(0, n) % base.length]
  return round === 0 ? colour : mixHex(colour, "#000000", Math.min(0.6, 0.2 * round))
}

// Whole percents that add up to exactly 100 (largest remainder: everyone gets the whole part, the rest go to the biggest fractions, the earlier one first on a tie). All zeros when there is no time.
export function sharesOf(seconds: readonly number[]): number[] {
  const total = seconds.reduce((sum, s) => sum + Math.max(0, s), 0)
  if (!(total > 0)) return seconds.map(() => 0)
  const exact = seconds.map((s) => (Math.max(0, s) / total) * 100)
  const shares = exact.map((x) => Math.floor(x + 1e-9))
  let left = 100 - shares.reduce((sum, s) => sum + s, 0)
  const order = Array.from(exact.keys()).sort((i, j) => exact[j] - Math.floor(exact[j]) - (exact[i] - Math.floor(exact[i])) || i - j)
  for (let k = 0; left > 0 && k < order.length; k += 1, left -= 1) shares[order[k]] += 1
  return shares
}

// A share as the screen says it: "48%", and "<1%" for a task so small that it rounds to nothing.
export function shareText(share: number): string {
  return share < 1 ? "<1%" : share + "%"
}

type Group = { key: string; label: string; seconds: number; colour: string }

// The panel for one day. It throws what buildDayView throws (a day that is not a day, a zone the browser does not know), so the screen can show its error line.
export function homeModel(input: { day: string; zone: string; score: DayScore; sessions: readonly DaySession[]; cutoffs?: ConditionCutoffs }): HomeModel {
  const condition = conditionFromMinutes(input.score.creditedMinutes, input.cutoffs)
  const palette = dayPaletteOf(condition)
  const view = buildDayView({ day: input.day, sessions: input.sessions, score: input.score, deviceZone: input.zone })
  const byId = new Map(input.sessions.map((session) => [session.id, session]))

  // The tasks, in the order they first appear in the day (the bars are in the order of the clock).
  const groups = new Map<string, Group>()
  const keyOfBar: string[] = []
  let timerTasks = 0
  view.bars.forEach((bar) => {
    const session = byId.get(bar.id)
    const learn = bar.learn
    const tag = session === undefined ? null : session.tag
    const key = learn !== null ? "learn:" + (learn.subject ?? "") : tag === null ? "none" : "tag:" + tag
    keyOfBar.push(key)
    const seconds = session === undefined ? bar.minutes * 60 : session.activeSeconds
    const group = groups.get(key)
    if (group !== undefined) {
      group.seconds += seconds
      return
    }
    if (learn !== null) {
      groups.set(key, { key, label: learn.subjectName ?? DAY_LEARN_NO_SUBJECT, seconds, colour: learn.colour })
      return
    }
    groups.set(key, { key, label: bar.tagLabel, seconds, colour: taskColour(palette, timerTasks) })
    timerTasks += 1
  })

  const ordered = [...groups.values()].sort((a, b) => b.seconds - a.seconds)
  const shares = sharesOf(ordered.map((group) => group.seconds))
  const tasks = ordered.map(
    (group, i): HomeTask => ({
      key: group.key,
      label: group.label,
      seconds: group.seconds,
      span: formatSpan(group.seconds / 60),
      share: shares[i],
      shareText: shareText(shares[i]),
      colour: group.colour,
    }),
  )

  // The sessions, the latest first (a list that grows at the top, so the newest never hides below the fold).
  const sessions = view.bars
    .map((bar, i): HomeSession => {
      const learn = bar.learn
      const name = learn === null ? bar.tagLabel : learn.title === "" ? learn.code : learn.code + " " + learn.title
      return {
        id: bar.id,
        clock: bar.startText + "\u2013" + bar.endText,
        name,
        span: formatSpan(bar.minutes),
        colour: groups.get(keyOfBar[i])?.colour ?? palette.accent,
      }
    })
    .reverse()

  return { condition, accent: palette.accent, tasks, sessions }
}
// AB:OVERVIEW.HOME:END
