import { useEffect, useId, useRef, useState } from "react"
import { BATH_HOLD_MAX_SECONDS, BATH_HOLD_MIN_SECONDS, OATH_HABITS, OATH_SETTINGS_DEFAULTS, canStepCutoff, isOathSettings, sameSettings, stepBathHold, stepCutoff, type CutoffSide, type OathHabit, type OathSettings } from "@/lib/oathMaths"
import { CUTOFF_SIDE_WORDS, HABIT_NAMES, bathSecondsText, cutoffName, levelValueText, levelsLine } from "@/lib/oathView"
import type { SettingsResult } from "@/lib/useOath"

// AB:OATH.LEVELS:START
// The sheet "Habit levels" of the Oath panel (DECISIONS_OATH_HABITS.md section 6, CONNECTIONS.md C117). OathPanel.tsx shows it in place of the home view (under the stopwatch) when the small button above the rows is pressed.
// It holds, for each habit, two steppers (Mediocre from, Good from) in the unit people think in (hours, ml, times), one line under them that says the three ranges in words, and one stepper for the seconds of the bath hold.
// The steppers are the ones of S and F (.ab-oath-stp) and stop where the rules stop (oathMaths.ts: stepCutoff, stepBathHold), so a set that the database would refuse cannot be made here.
// NOTHING changes until Save is pressed: the steppers move a draft that lives only in this component, and going Back drops it. Save sends all seven numbers together (useOath.ts: saveSettings). A saved number re-scores every past day, because the levels are worked out when shown.
// "Back to the starting numbers" is shown only while numbers are saved (saved) and asks the database to forget them. Save and that button need the connection (online); the steppers work without it.
// The draft follows the database while it was not edited (another device saved, a new reading); an edited draft is never overwritten.

type OathLevelsProps = {
  // what the database holds: the saved numbers, or the starting numbers while none were saved
  settings: OathSettings
  // numbers were saved (a row exists): only then the starting numbers can be asked for again
  saved: boolean
  online: boolean
  onSave: (settings: OathSettings) => Promise<SettingsResult>
  onReset: () => Promise<SettingsResult>
  onBack: () => void
}

type StepperProps = {
  label: string
  name: string
  value: string
  canLower: boolean
  canRaise: boolean
  busy: boolean
  onLower: () => void
  onRaise: () => void
}

function Stepper({ label, name, value, canLower, canRaise, busy, onLower, onRaise }: StepperProps) {
  return (
    <div className="ab-oath-lvrow" role="group" aria-label={name}>
      <span className="ab-oath-lvlab">{label}</span>
      <div className="ab-oath-stp">
        <button type="button" aria-label={"Lower " + name.toLowerCase()} disabled={busy || !canLower} onClick={onLower}>
          −
        </button>
        <span className="ab-oath-v" aria-live="polite">
          {value}
        </span>
        <button type="button" aria-label={"Raise " + name.toLowerCase()} disabled={busy || !canRaise} onClick={onRaise}>
          +
        </button>
      </div>
    </div>
  )
}

const SIDES: readonly CutoffSide[] = ["mediocreFrom", "goodFrom"]

export default function OathLevels({ settings, saved, online, onSave, onReset, onBack }: OathLevelsProps) {
  const [draft, setDraft] = useState<OathSettings>(settings)
  const [seen, setSeen] = useState<OathSettings>(settings)
  const [busy, setBusy] = useState<"save" | "reset" | null>(null)
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const alive = useRef(true)
  const titleId = useId()

  // The database said something new (another device saved, a reading): a draft that was not edited follows it, an edited one stays. The state is settled while drawing (React's way to follow a prop).
  if (!sameSettings(seen, settings)) {
    setSeen(settings)
    if (sameSettings(draft, seen)) setDraft(settings)
  }

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // The sheet takes the place of the home view, so the focus goes to its first button.
  useEffect(() => {
    backRef.current?.focus({ preventScroll: true })
  }, [])

  const working = busy !== null
  const dirty = !sameSettings(draft, settings)
  const canSave = online && dirty && !working && isOathSettings(draft)

  const edit = (next: OathSettings) => {
    setDraft(next)
    setSaid(null)
  }
  const moveLevel = (habit: OathHabit, side: CutoffSide, direction: 1 | -1) => {
    edit({ ...draft, levels: { ...draft.levels, [habit]: stepCutoff(habit, side, draft.levels[habit], direction) } })
  }
  const moveHold = (direction: 1 | -1) => {
    edit({ ...draft, bathHoldSeconds: stepBathHold(draft.bathHoldSeconds, direction) })
  }

  const save = async () => {
    if (!canSave) return
    setBusy("save")
    setSaid(null)
    const result = await onSave(draft)
    if (!alive.current) return
    setBusy(null)
    setSaid(result.ok ? { ok: true, text: "Saved." } : { ok: false, text: result.text })
  }

  const reset = async () => {
    if (!online || working) return
    setBusy("reset")
    setSaid(null)
    const result = await onReset()
    if (!alive.current) return
    setBusy(null)
    if (result.ok) {
      setDraft(OATH_SETTINGS_DEFAULTS)
      setSaid({ ok: true, text: "Back to the starting numbers." })
    } else {
      setSaid({ ok: false, text: result.text })
    }
  }

  const status = said !== null ? said.text : online ? "" : "Saving needs a connection."

  return (
    <section className="ab-oath-lv" aria-labelledby={titleId}>
      <div className="ab-oath-lvhead">
        <button ref={backRef} className="ab-oath-lvback" type="button" onClick={onBack}>
          Back
        </button>
        <h3 id={titleId} className="ab-oath-lvtitle">
          Habit levels
        </h3>
      </div>
      <p className="ab-oath-lvnote">Where a level starts. Nothing changes until you press Save. A saved number re-scores every past day.</p>
      {OATH_HABITS.map((habit) => {
        const cutoffs = draft.levels[habit]
        return (
          <div key={habit} className="ab-oath-lvgroup" role="group" aria-label={HABIT_NAMES[habit]}>
            <h4 className="ab-oath-lvname">{HABIT_NAMES[habit]}</h4>
            {SIDES.map((side) => (
              <Stepper
                key={side}
                label={CUTOFF_SIDE_WORDS[side]}
                name={cutoffName(habit, side)}
                value={levelValueText(habit, cutoffs[side])}
                canLower={canStepCutoff(habit, side, cutoffs, -1)}
                canRaise={canStepCutoff(habit, side, cutoffs, 1)}
                busy={working}
                onLower={() => moveLevel(habit, side, -1)}
                onRaise={() => moveLevel(habit, side, 1)}
              />
            ))}
            <p className="ab-oath-lvline">{levelsLine(habit, cutoffs)}</p>
          </div>
        )
      })}
      <div className="ab-oath-lvgroup" role="group" aria-label="Bath">
        <h4 className="ab-oath-lvname">Bath</h4>
        <Stepper
          label="Hold for"
          name="Bath, hold time"
          value={bathSecondsText(draft.bathHoldSeconds)}
          canLower={draft.bathHoldSeconds > BATH_HOLD_MIN_SECONDS}
          canRaise={draft.bathHoldSeconds < BATH_HOLD_MAX_SECONDS}
          busy={working}
          onLower={() => moveHold(-1)}
          onRaise={() => moveHold(1)}
        />
        <p className="ab-oath-lvline">How long the Face washes label is held to mark the day as bathed.</p>
      </div>
      <div className="ab-oath-lvact">
        <button className="ab-oath-lvsave" type="button" disabled={!canSave} onClick={() => void save()}>
          {busy === "save" ? "Saving…" : "Save"}
        </button>
        {saved ? (
          <button className="ab-oath-lvreset" type="button" disabled={!online || working} onClick={() => void reset()}>
            {busy === "reset" ? "Going back…" : "Back to the starting numbers"}
          </button>
        ) : null}
        <p className="ab-oath-lvstatus" role="status" data-bad={said !== null && !said.ok ? "true" : undefined}>
          {status}
        </p>
      </div>
    </section>
  )
}
// AB:OATH.LEVELS:END
