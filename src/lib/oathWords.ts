import type { OathBreakReply, OathStep } from "@/lib/oathApi"
import { keptWords } from "@/lib/oathView"

// AB:OATH.WORDS:START
// Every fixed word of the pledge and of the break path, and the small rules behind them. No screen and no database call.
// The MESSAGES are not here: they live only in the database (oath_messages) and come one at a time through oathPickMessage. What is here is what never changes: the pledge, the names of the buttons, the four orders of the last screen,
// the lines said when a message cannot be read, the filling of the two slots of a message ({time}, {best_time}) and the outside hour. See CONNECTIONS.md C112.

// The pledge. OATH_PLEDGE_DAYS is the ONE place for the number of days: change it here (for example to "365 days").
export const OATH_PLEDGE_DAYS = "X or Y days"
export const OATH_PLEDGE_BEFORE = "This is not an easy task. You will want to go back to how you were. Please don’t. Are you prepared for the strain of the next "
export const OATH_PLEDGE_AFTER = "?"

export const OATH_WORDS = {
  pledgeKicker: "Before you start",
  pledgeYes: "I am prepared to suffer for my wellbeing.",
  pledgeNo: "I still wanna be miserable.",
  firstKicker: "Break the oath",
  secondKicker: "Wait",
  aggressiveKicker: "Last step",
  restartKicker: "Count reset",
  keep: "Don’t break the oath",
  betray: "Betray yourself",
  outside: "I’ll go outside for 1 hour",
  anyway: "Break it anyway",
  reset: "Reset the count",
  reading: "Reading the message…",
  triggerAsk: "What set it off?",
  skip: "Skip",
  back: "Back to the Oath",
  begun: "The oath has begun.",
  seeYou: "The clock keeps running. See you in an hour.",
  gone: "The oath is not running any more.",
  already: "An oath is already running.",
  shortRun: "Under a minute, so this run was not counted.",
  outsideDone: "You got through the urge. That was the hard part.",
} as const

// The orders of the last screen. A tap ticks one; "Wash your face" adds 1 to F and "Drink water" adds one level of 200 ml to W.
export const OATH_ORDERS = [
  { key: "phone", words: "Put the phone down", adds: null },
  { key: "room", words: "Leave the room", adds: null },
  { key: "face", words: "Wash your face", adds: "F" },
  { key: "water", words: "Drink water", adds: "W" },
] as const

// Said only when a message cannot be read (no connection, or none is loaded), so that no step is ever an empty screen. These are not messages of the banks.
export const OATH_FALLBACK: Readonly<Record<OathStep, string>> = {
  first: "You have kept this for {time}. Are you sure?",
  second: "Give it one hour before you decide. Go outside, then see.",
  aggressive: "Put the phone down, leave the room and wash your face. You have kept this for {time}.",
  restart: "The count is reset. Take the oath when you’re ready.",
}

const SLOT = /\{(time|best_time)\}/g

function capital(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1)
}

// Puts the time kept in words into the two slots. Nothing else in the text is touched. A slot that opens a sentence starts with a capital letter, and a text written all in capitals gets its words in capitals too.
export function fillOathSlots(text: string, seconds: number | null, bestSeconds: number | null): string {
  const rest = text.replace(SLOT, "")
  const shout = /[A-Z]/.test(rest) && rest === rest.toUpperCase()
  return text.replace(SLOT, (_found: string, name: string, at: number) => {
    const words = keptWords((name === "time" ? seconds : bestSeconds) ?? 0)
    if (shout) return words.toUpperCase()
    const before = text.slice(0, at)
    return before === "" || /[.!?…]["'”’)]*\s+$/.test(before) ? capital(words) : words
  })
}

// "Don’t break the oath" was tapped.
export function keepLine(seconds: number): string {
  return "Good. " + capital(keptWords(seconds)) + " and counting."
}

// The line under the message after a reset: how long this run was, and the best one.
export function resultLine(result: Pick<OathBreakReply, "saved" | "seconds" | "bestSeconds" | "isNewBest">): string {
  if (!result.saved) return OATH_WORDS.shortRun
  const kept = "You kept it for " + keptWords(result.seconds) + "."
  if (result.isNewBest) return kept + " That is your best run."
  return result.bestSeconds === null ? kept : kept + " Best run: " + keptWords(result.bestSeconds) + "."
}

// The outside hour, from the end the database keeps. After it has ended the panel says so for three hours (no memory of its own: every device says the same).
export const OUTSIDE_SECONDS = 3600
export const OUTSIDE_DONE_SHOWN_MS = 3 * 60 * 60 * 1000

export type OutsideHour = { kind: "none" } | { kind: "running"; left: number } | { kind: "done" }

export function outsideHour(untilMs: number | null, serverNowMs: number): OutsideHour {
  if (untilMs === null) return { kind: "none" }
  if (serverNowMs < untilMs) return { kind: "running", left: Math.min(OUTSIDE_SECONDS, Math.ceil((untilMs - serverNowMs) / 1000)) }
  return serverNowMs - untilMs < OUTSIDE_DONE_SHOWN_MS ? { kind: "done" } : { kind: "none" }
}

// "59:07" (the hour starts at "60:00").
export function countdownText(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0")
}
// AB:OATH.WORDS:END
