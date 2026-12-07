import { useEffect, useMemo, useRef, useState } from "react"
import GooeyNav from "@/components/GooeyNav"
import type { LearnLabel } from "@/lib/learnLabel"
import { labelOf, reviewGroups, reviewPlace, reviewView, sideColour, sideWord, sidesOf, type LearnChoice } from "@/lib/timerLearn"

// AB:TIMER.LEARN-PICK:START
// The learn pick of the Pro Timer screen (Packet C1): a pill that shows the item chosen (or "Pick an item") and opens a list of the items that can be timed now (the started ones, then the finished ones for a review),
// and under it, for an item that has a source of its own (a Coursera lesson, Pro Git), the two sides of the pick: the source of the item | Own (the gooey switch, GooeyNav.tsx).
// The started items are a flat list. The finished ones are shown one level at a time: a tier, then its subjects, then the regions of a subject, then the items of a region (reviewGroups and reviewView in timerLearn.ts).
// Choosing a group hides everything else, and the back row at the top goes up one level. Only a place that has a finished item in it is listed, so a tier, a subject or a region that is not started never shows.
// The sheet opens at the region of the item that is picked for a review, and at the first screen otherwise.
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

// The little arrow of a group row: it points right; on the back row the css turns it to point left.
function Chevron() {
  return (
    <svg className="ab-learn-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}

export default function LearnPicker({ choices, loaded, pick, disabled, flat, onPick }: LearnPickerProps) {
  const [open, setOpen] = useState(false)
  // Where the review list is, as keys from the top ([] is the first screen). It is set when the sheet opens and by the group rows and the back row. What is drawn is always checked against the groups (reviewView).
  const [path, setPath] = useState<readonly string[]>([])
  const sheet = useRef<HTMLDivElement | null>(null)
  // The row that should have the focus after the list changed: the back row after going in, the row that was left after going back (a row of the old list is gone, and the focus would fall to the page).
  const focusKey = useRef<string | null>(null)
  const picked = pick === null ? null : (choices.find((c) => c.what === pick.what && c.kind === pick.kind) ?? null)
  const sides = picked === null ? [] : sidesOf(picked)
  const side = pick?.via ?? ""
  const sideAt = Math.max(0, sides.indexOf(side))
  const empty = loaded && choices.length === 0
  const groups = useMemo(() => reviewGroups(choices), [choices])
  const view = reviewView(groups, path)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open])

  useEffect(() => {
    const key = focusKey.current
    if (key === null) return
    focusKey.current = null
    Array.from(sheet.current?.querySelectorAll<HTMLElement>("[data-key]") ?? [])
      .find((el) => el.dataset.key === key)
      ?.focus()
  }, [path])

  const openSheet = () => {
    setPath(picked !== null && picked.kind === "review" ? reviewPlace(picked) : [])
    setOpen(true)
  }
  const goIn = (keys: readonly string[]) => {
    focusKey.current = "back"
    setPath(keys)
  }
  const goUp = () => {
    focusKey.current = view.path[view.path.length - 1] ?? null
    setPath(view.path.slice(0, -1))
  }

  const text = !loaded ? "Reading..." : empty ? "Start an item in Learn first" : picked !== null ? picked.id + " \u00b7 " + picked.title : "Pick an item"
  const working = choices.filter((c) => c.kind === "first")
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
  // A row that opens a group: its name, how many finished items are in it, and an arrow. The colour dot is the subject colour (a tier and a region have none).
  const group = (key: string, label: string, count: number, index: number, colour: string | null, next: readonly string[]) => (
    <button
      key={key}
      type="button"
      className="ab-learn-grouphead"
      data-key={key}
      style={{ ["--i" as string]: index }}
      aria-label={label + ", " + count + (count === 1 ? " finished item" : " finished items")}
      onClick={() => goIn(next)}
    >
      {colour === null ? null : <i className="ab-learn-dot" style={{ background: colour }} aria-hidden="true" />}
      <b className="ab-learn-row-label">{label}</b>
      <em className="ab-learn-count">{count}</em>
      <Chevron />
    </button>
  )

  const { tier, subject, region } = view
  const trail: string[] = []
  if (tier !== null) trail.push(tier.name)
  if (subject !== null) trail.push(subject.name)
  if (region !== null) trail.push(region.id + " \u00b7 " + region.name)

  return (
    <div className="ab-learn-pick">
      <button type="button" className="ab-learn-pill" disabled={disabled || !loaded || empty} aria-haspopup="dialog" aria-expanded={open} onClick={openSheet}>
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
          <div ref={sheet} className="ab-learn-sheet" role="dialog" aria-label="Working on" onClick={(event) => event.stopPropagation()}>
            {tier === null ? (
              <>
                <p className="ab-learn-sheet-title">Working on</p>
                {working.map((c, i) => row(c, i))}
                {groups.length > 0 ? <p className="ab-learn-sheet-title">Finished, for a review</p> : null}
                {groups.map((t, i) => group(t.key, t.name, t.count, working.length + i, null, [t.key]))}
              </>
            ) : (
              <>
                <button key="back" type="button" className="ab-learn-grouphead ab-learn-back" data-key="back" aria-label={"Back from " + (trail[trail.length - 1] ?? "")} onClick={goUp}>
                  <Chevron />
                  <b className="ab-learn-row-label">{trail.join(" \u203a ")}</b>
                </button>
                {subject === null ? tier.subjects.map((x, i) => group(x.key, x.name, x.count, i + 1, x.colour, [tier.key, x.key])) : null}
                {subject !== null && region === null ? subject.regions.map((r, i) => group(r.key, r.id + " \u00b7 " + r.name, r.choices.length, i + 1, null, [tier.key, subject.key, r.key])) : null}
                {region !== null ? region.choices.map((c, i) => row(c, i + 1)) : null}
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
// AB:TIMER.LEARN-PICK:END
