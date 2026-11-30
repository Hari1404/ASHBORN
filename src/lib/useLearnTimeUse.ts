import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { learnTimeUse } from "@/lib/learnApi"
import type { LearnSessionUse } from "@/lib/learnRules"

// AB:LEARN.TIME-USE:START
// The time that was logged on Learn items (Packet B2, chunk 4), read from the database (learn_time_use) by a hook of its own, apart from the Learn state: the facts (started, done) and the
// minutes come from two different functions, and a failed read of the minutes must never hide the facts. The sessions are NULL whenever the time is NOT KNOWN: before the first answer and
// after a read that failed (an old list is not kept, because an old number would be said as if it were true). null is not 0: an empty list is a time that was read and says nothing was logged.
// The Learn screen turns the list into seconds with learnTimeTotals; the time line of the card and the soft warning before End use them (a time that is not known says only the range and never warns).
// It reads when the Guide opens, when the page comes back to the front and when the connection returns. Only the newest read counts: a read that began earlier and answers later is dropped.
// Nothing here writes. The minutes change only when a timer session is saved, so there is no read after Start, End or Undo; the next return to the page reads them again.
// What is tied to the database and the screens: see CONNECTIONS.md. The tests are in src/lib/useLearnTimeUse.test.ts.

export type LearnTimeUse = {
  sessions: readonly LearnSessionUse[] | null // the saved sessions added up per (what, via, kind), or null when the time is not known
  reload: () => Promise<void>
}

export function useLearnTimeUse(): LearnTimeUse {
  const [sessions, setSessions] = useState<readonly LearnSessionUse[] | null>(null)
  const mounted = useRef(true)
  const epoch = useRef(0) // goes up each time a read begins: a read that began before is out of date

  // The two answers are handled in callbacks of the promise (not after an await in the body), so no state is set while the effect below is still running.
  const read = useCallback((): Promise<void> => {
    epoch.current += 1
    const began = epoch.current
    const current = () => mounted.current && epoch.current === began
    return learnTimeUse().then(
      (next) => {
        if (current()) setSessions(next)
      },
      () => {
        if (current()) setSessions(null)
      },
    )
  }, [])

  useEffect(() => {
    mounted.current = true // again: strict mode runs this effect, its clean-up, and this effect once more
    void read()
    const again = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return
      void read()
    }
    document.addEventListener("visibilitychange", again)
    window.addEventListener("online", again)
    return () => {
      mounted.current = false
      document.removeEventListener("visibilitychange", again)
      window.removeEventListener("online", again)
    }
  }, [read])

  return useMemo(() => ({ sessions, reload: read }), [sessions, read])
}
// AB:LEARN.TIME-USE:END
