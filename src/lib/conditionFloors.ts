import { floorsLoad, type FloorsLoaded } from "@/lib/floorsApi"
import { CONDITION_WAIT_MS, conditionCutoffsForDay, type ConditionCutoffs } from "@/lib/overviewCondition"

// AB:OVERVIEW.CONDFLOOR:START
// The floor behind the colour of a day, for every screen of the Overview that has to judge a day (OverviewBackground, OverviewHud, OverviewDayView and the home panel). The rule itself is in overviewCondition.ts (conditionCutoffsForDay); this file only FETCHES what that rule needs, so that the rule stays pure. See CONNECTIONS.md C64.
// readConditionFloors never throws and never waits for longer than floorsLoad itself: Floors that was never started, that cannot be read, or that has no connection all give null, and the screens then judge the day by the fallback numbers. Reads that run at the same moment share ONE call (the background and the HUD open together), and an answer is kept for CONDITION_FLOORS_KEEP_MS so that the day screen and the week row do not ask again for every day they open. Only an answer that holds a state is kept: a null (not started, or offline) is asked again next time, because it is cheap and it can change.
export const CONDITION_FLOORS_KEEP_MS = 30_000

let kept: { at: number; promise: Promise<FloorsLoaded | null> } | null = null

export function readConditionFloors(now: number = Date.now()): Promise<FloorsLoaded | null> {
  if (kept !== null && now - kept.at < CONDITION_FLOORS_KEEP_MS) return kept.promise
  const promise: Promise<FloorsLoaded | null> = floorsLoad().then(
    (loaded) => loaded,
    () => null,
  )
  const mine = { at: now, promise }
  kept = mine
  void promise.then((loaded) => {
    if (loaded === null && kept === mine) kept = null
  })
  return promise
}

// The same read, but it gives null when the floor is not there within waitMs (CONDITION_WAIT_MS by default). For the screens that read a day together with its floor and must not be held back by it: the day screen and the home panel. A late answer changes nothing for that read (the answer is kept for the next one).
export function readConditionFloorsWithin(waitMs: number = CONDITION_WAIT_MS): Promise<FloorsLoaded | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), waitMs)
    void readConditionFloors().then((loaded) => {
      clearTimeout(timer)
      resolve(loaded)
    })
  })
}

// Forgets the kept answer (the Floors screen changes a setting and a screen of the Overview must see it at once; the tests use it between two cases).
export function forgetConditionFloors(): void {
  kept = null
}

// The cut-offs of one day from what readConditionFloors gave (null gives the fallback). The minutes typed for GOOD (goodFrom of the answer) are taken into the rule.
export function cutoffsOfDay(loaded: FloorsLoaded | null, day: string): ConditionCutoffs {
  return conditionCutoffsForDay(loaded === null ? null : loaded.state, day, loaded === null ? undefined : loaded.goodFrom)
}
// AB:OVERVIEW.CONDFLOOR:END
