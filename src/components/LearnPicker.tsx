import { useEffect, useState } from "react"
import GooeyNav from "@/components/GooeyNav"
import type { LearnLabel } from "@/lib/learnLabel"
import { labelOf, sideColour, sideWord, sidesOf, type LearnChoice } from "@/lib/timerLearn"

// AB:TIMER.LEARN-PICK:START
// The learn pick of the Pro Timer screen (Packet C1): a pill that shows the item chosen (or "Pick an item") and opens a list of the items that can be timed now (the started ones, then the finished ones for a review),
// and under it, for an item that has a source of its own (a Coursera lesson, Pro Git), the two sides of the pick: the source of the item | Own (the gooey switch, GooeyNav.tsx).
// It draws only what the screen gives it. The choices come from timerLearn.ts (learnChoices), the label goes back to the screen (onPick) and from there to useTimer (chooseLearn), which sends it at Start.
// While the facts of Learn are not read yet, the pill is off ("Reading..."): an item could be started or finished on another device. With no item that can be timed the pill says so instead of opening an empty list.
// What is tied to the database and the screen: see CONNECTIONS.md C87. The look is in timer.css, the part of the css file with the same tag.

export type LearnPickerProps = {
  choices: readonly LearnChoice[]
  loaded: boolean
  pick: LearnLabel | null
  disabled: boolean
  flat: boolean
  onPick: (label: LearnLabel | null) => void
}

export default function LearnPicker({ choices, loaded, pick, disabled, flat, onPick }: LearnPickerProps) {
  const [open, setOpen] = useState(false)
  const picked = pick === null ? null : (choices.find((c) => c.what === pick.what && c.kind === pick.kind) ?? null)
  const sides = picked === null ? [] : sidesOf(picked)
  const side = pick?.via ?? ""
  const sideAt = Math.max(0, sides.indexOf(side))
  const empty = loaded && choices.length === 0

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open])

  const text = !loaded ? "Reading..." : empty ? "Start an item in Learn first" : picked !== null ? picked.id + " \u00b7 " + picked.title : "Pick an item"
  const working = choices.filter((c) => c.kind === "first")
  const finished = choices.filter((c) => c.kind === "review")
  const row = (choice: LearnChoice, index: number) => (
    <button
      key={choice.key}
      type="button"
      className="ab-learn-row"
      style={{ ["--i" as string]: index }}
      aria-pressed={picked?.key === choice.key}
      onClick={() => {
        onPick(labelOf(choice, choice.preset))
        setOpen(false)
      }}
    >
      <i className="ab-learn-dot" style={{ background: choice.colour }} aria-hidden="true" />
      <b className="ab-learn-row-label">
        {choice.id} {"\u00b7"} {choice.title}
      </b>
      {choice.kind === "review" ? <em className="ab-learn-row-note">review</em> : null}
    </button>
  )

  return (
    <div className="ab-learn-pick">
      <button type="button" className="ab-learn-pill" disabled={disabled || !loaded || empty} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        {picked === null ? null : <i className="ab-learn-dot" style={{ background: picked.colour }} aria-hidden="true" />}
        <span className="ab-learn-pill-text">{text}</span>
      </button>
      {picked !== null && sides.length > 1 ? (
        <GooeyNav
          className="ab-learn-sides"
          ariaLabel="Learning from"
          size="sm"
          flat={flat}
          disabled={disabled}
          items={sides.map((path) => ({ label: sideWord(path) }))}
          activeIndex={sideAt}
          color={sideColour(sides[sideAt] ?? "own", picked.colour)}
          onChange={(index) => onPick(labelOf(picked, sides[index] ?? "own"))}
        />
      ) : null}
      {open ? (
        <div className="ab-learn-dim" onClick={() => setOpen(false)}>
          <div className="ab-learn-sheet" role="dialog" aria-label="Working on" onClick={(event) => event.stopPropagation()}>
            <p className="ab-learn-sheet-title">Working on</p>
            {working.map((c, i) => row(c, i))}
            {finished.length > 0 ? <p className="ab-learn-sheet-title">Finished, for a review</p> : null}
            {finished.map((c, i) => row(c, working.length + i))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
// AB:TIMER.LEARN-PICK:END
