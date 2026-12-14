import Comeback from "@/components/Comeback"
import GooeyNav from "@/components/GooeyNav"
import HoldButton from "@/components/HoldButton"
import LearnPicker from "@/components/LearnPicker"
import Milestone from "@/components/Milestone"
import OathPanel, { type OathPhase } from "@/components/OathPanel"
import StopAlert from "@/components/StopAlert"
import TagPicker from "@/components/TagPicker"
import TimerBackground from "@/components/TimerBackground"
import TimerBall from "@/components/TimerBall"
import { learnLabelLine } from "@/lib/learnLabel"
import { LITE_LEVEL } from "@/lib/lite"
import type { MilestoneVisuals } from "@/lib/milestoneLines"
import { learnChoices, runningSwitch, sideColour, sideWord, splitText } from "@/lib/timerLearn"
import { useLearnState } from "@/lib/useLearnState"
import { canDrawWebgl2 } from "@/lib/timerWarmup"
import { currentSide, formatClock, qualityOf, sideSeconds } from "@/lib/timerMaths"
import { useTimer, type EndNotice } from "@/lib/useTimer"
import { useMemo, useState } from "react"
import "../timer.css"

// AB:TIMER.SCREEN:START
// The Pro Timer screen. It is shown at the page address #timer (SignedInStub.tsx chooses it, see CONNECTIONS.md C30).
// Big clock: the seconds of the running session. Small clock under it: the total of the day, saved sessions plus the running one.
// Behind the big clock sits the glowing ball (TimerBall.tsx). It lights when a session starts, changes colour as the session gets deeper, stops and dims when paused, and fades when the session ends.
// Behind everything, over the whole screen, sits the moving background (TimerBackground.tsx, drawn by our own canvas). It is the first thing inside the main element, it has a colour of the same family as the ball (the same palette number) and starts black, and the screen is black without a session (see CONNECTIONS.md C37 and C38). It is told when the session is paused, and then its flow stands still, as the ball does.
// Start and Pause / Resume are normal taps. End Session is the library Hold Button (src/components/HoldButton.tsx, never edited): hold it until it is full. It does not end the session: it opens the stop alert (StopAlert.tsx, the last thing inside the main element), which pauses the session and offers I'M DONE and GO BACK IN (see CONNECTIONS.md C43).
// After GO BACK IN the comeback message (Comeback.tsx) floats over the screen for a few seconds, while the hook has one (see CONNECTIONS.md C48). The milestone message (Milestone.tsx) floats at the bottom for 30 seconds, while the hook has one (see CONNECTIONS.md C51). Both sit just before the stop alert, so the stop alert stays the last thing inside the main element.
// The Oath (OathPanel.tsx: the icon at the top left and its panel) is the last thing before the stop alert, so that the stop alert stays the last child and covers it (see CONNECTIONS.md C111).
// The ball sits in a box that is larger than the dial, and the ball is a share of that box (see CONNECTIONS.md C31).
// The look of the clock digits (Space Grotesk, fixed width) is in timer.css (see CONNECTIONS.md C32).
// While the first reading is on its way (the link is loading) the screen does not show zeros that would jump to the real numbers: the two clocks are invisible, and where the buttons will be there is a faint blank pill (ab-timer-wait) that is not a button. When the reading is there, the clocks and the buttons fade in together (timer.css, CONNECTIONS.md C46).
// On a phone the screen is one column: the dial, then the line, then the buttons. On a wide screen (a laptop) the dial is a big circle on the left and the line and the buttons stand on the right, inside the box ab-timer-side (see CONNECTIONS.md C39). While no session runs, the tag picker (TagPicker.tsx, Packet 10C2) is the first thing inside the buttons box, above Start: a blank pill while the first reading is on its way, the pill (phone) or the chips (wide screen) after it. While a session runs there is no picker; the name of its tag is one small line inside the dial under the day total (ab-tag-line), and nothing for a session with no tag (see CONNECTIONS.md C56). The rest that comes later goes into the side box too.

// What the screen really draws, told to the hook when it picks a milestone line (the line about the ball is only true when the ball is drawn: the same condition as TimerBall.tsx, see CONNECTIONS.md C51). It is asked only at a milestone, when a session is already shown.
function drawnNow(): MilestoneVisuals {
  return { ball: canDrawWebgl2() }
}

function noticeText(notice: EndNotice): string {
  const head = notice.capped ? "Day ended at midnight. " : ""
  if (!notice.saved || notice.seconds === null) return head + "Under 1 minute, so it was not saved."
  return head + "Saved " + formatClock(notice.seconds) + " (" + qualityOf(notice.seconds) + ")."
}

export default function TimerScreen() {
  const timer = useTimer({ drawn: drawnNow })
  // Packet C1: which kind of label the picker shows (Tag or Learn), and the facts of Learn that the learn picker lists items from (CONNECTIONS.md C87).
  const [mode, setMode] = useState<"tag" | "learn">("tag")
  const learn = useLearnState()
  const choices = useMemo(() => learnChoices(learn.facts), [learn.facts])
  const ready = timer.link === "online" && !timer.busy
  // The Oath (Packet OATH2B, CONNECTIONS.md C111): while its panel is open (or opening or closing) the timer behind it takes no tap or focus, and while it is fully open it is hidden.
  const [oath, setOath] = useState<OathPhase>("closed")

  // Packets C2 and C3 (CONNECTIONS.md C89 and C90): while a session runs on an item with a source of its own, the two sides can be switched. The side shown is the one the person just tapped until the database has answered (then the answer decides).
  const [tapped, setTapped] = useState<string | null>(null)
  const [nudge, setNudge] = useState(0)
  // The tapped side is forgotten the moment the call is over (adjusted while drawing, not in an effect: the screen never draws the old tap once more).
  const [wasBusy, setWasBusy] = useState(timer.busy)
  if (wasBusy !== timer.busy) {
    setWasBusy(timer.busy)
    if (!timer.busy) setTapped(null)
  }
  const running = timer.status !== "idle"
  const sw = running ? runningSwitch(timer.runningLearn) : null
  const startVia = timer.runningLearn?.via ?? null
  const sideNow = sw === null ? null : ((timer.busy ? tapped : null) ?? currentSide(startVia, timer.runningSides))
  const split = sw === null ? null : sideSeconds(startVia, timer.runningSides, timer.seconds)
  const splitLine = split === null ? "" : splitText(split)
  const lineColour = sw === null || sideNow === null ? undefined : sideColour(sideNow, sw.colour)
  // The line under the clock names the source the session is on NOW (not the one it started with).
  const runningLearnLine =
    timer.runningLearn === null ? null : learnLabelLine(sideNow === null ? timer.runningLearn : { ...timer.runningLearn, via: sideNow })

  let note = ""
  if (timer.link === "offline") note = "No connection. Waiting to reconnect."
  else if (timer.link === "problem") note = timer.problem
  else if (timer.notice !== null) note = noticeText(timer.notice)
  // The stop alert also says the time of each source (Packet C2, CONNECTIONS.md C89). Only the alert says it: the line behind it (inert) stays as it is, so the words are not there twice.
  const alertNote = note !== "" ? note : splitLine

  return (
    <main className="ab-timer" data-state={timer.status} data-link={timer.link} data-oath={oath === "closed" ? undefined : oath}>
      <TimerBackground active={timer.status !== "idle"} paused={timer.status === "paused"} seconds={timer.seconds} seed={timer.ringSeed} />
      <div className="ab-timer-dial" inert={oath !== "closed"}>
        <TimerBall
          active={timer.status !== "idle"}
          paused={timer.status === "paused"}
          seconds={timer.seconds}
          seed={timer.ringSeed}
        />
        <div className="ab-timer-readout">
          <p className="ab-timer-big" role="timer">
            {formatClock(timer.seconds)}
          </p>
          <p className="ab-timer-small">{formatClock(timer.dayTotal)}</p>
          {runningLearnLine !== null ? (
            <p className="ab-tag-line" role="note" aria-label={"Learning: " + runningLearnLine} style={lineColour === undefined ? undefined : { color: lineColour }}>
              {runningLearnLine}
            </p>
          ) : null}
          {timer.runningTag === null ? null : (
            <p className="ab-tag-line" role="note" aria-label={"Tag: " + timer.runningTag}>
              {timer.runningTag}
            </p>
          )}
        </div>
      </div>
      <div className="ab-timer-side" inert={timer.stopAlert !== null || oath !== "closed"}>
        <p className="ab-timer-note" role="status">
          {note}
        </p>
        {timer.link === "problem" ? (
          <button className="ab-timer-retry" type="button" onClick={timer.retry}>
            Try again
          </button>
        ) : null}
        <div className="ab-timer-actions" data-run={sw !== null ? "true" : undefined}>
          {timer.link === "loading" ? <div className="ab-tag-wait" aria-hidden="true" /> : null}
          {timer.link !== "loading" && timer.status === "idle" ? (
            <GooeyNav
              className="ab-timer-mode"
              ariaLabel="Kind of label"
              flat={LITE_LEVEL > 0}
              disabled={!ready}
              items={[{ label: "Tag" }, { label: "Learn" }]}
              activeIndex={mode === "tag" ? 0 : 1}
              onChange={(index) => {
                // One label per session: leaving a side drops what was picked on it.
                if (index === 1) timer.chooseTag(null)
                else timer.chooseLearn(null)
                setMode(index === 1 ? "learn" : "tag")
              }}
            />
          ) : null}
          {timer.link !== "loading" && timer.status === "idle" && mode === "learn" ? (
            <LearnPicker choices={choices} loaded={learn.loaded} pick={timer.learnPick} disabled={!ready} flat={LITE_LEVEL > 0} onPick={timer.chooseLearn} />
          ) : null}
          {timer.link !== "loading" && timer.status === "idle" && mode === "tag" ? (
            <TagPicker tags={timer.tags} tagId={timer.tagId} disabled={!ready} onChoose={timer.chooseTag} onOpen={timer.reloadTags} onAdd={timer.addTag} onRename={timer.renameTag} onRemove={timer.archiveTag} />
          ) : null}
          {timer.link === "loading" ? (
            <div className="ab-timer-wait" aria-hidden="true" />
          ) : timer.status === "idle" ? (
            <button className="ab-timer-pill" type="button" disabled={!ready} onClick={timer.start}>
              Start
            </button>
          ) : (
            <>
              {sw !== null && sideNow !== null ? (
                <div
                  className="ab-learn-run"
                  data-paused={timer.status === "paused" ? "true" : undefined}
                  data-nudge={nudge === 0 ? "0" : nudge % 2 === 1 ? "1" : "2"}
                  onClickCapture={(event) => {
                    // A paused session cannot switch (the database refuses it too): the tap is stopped here and the switch shakes once.
                    if (timer.status !== "paused") return
                    event.stopPropagation()
                    event.preventDefault()
                    setNudge((n) => n + 1)
                  }}
                >
                  <GooeyNav
                    className="ab-learn-run-nav"
                    ariaLabel="Learning from"
                    size="md"
                    flat={LITE_LEVEL > 0}
                    disabled={!ready && timer.status !== "paused"}
                    items={sw.sides.map((path) => ({ label: sideWord(path) }))}
                    activeIndex={Math.max(0, sw.sides.indexOf(sideNow))}
                    color={sideColour(sideNow, sw.colour)}
                    colors={sw.sides.map((path) => sideColour(path, sw.colour))}
                    animationTime={560}
                    particleCount={12}
                    onChange={(index) => {
                      const to = sw.sides[index]
                      if (!ready || to === undefined || to === sideNow || timer.status !== "running") return
                      setTapped(to)
                      timer.switchSide(to)
                    }}
                  />
                </div>
              ) : null}
              <button
                className="ab-timer-pill"
                type="button"
                disabled={!ready}
                onClick={timer.status === "running" ? timer.pause : timer.resume}
              >
                {timer.status === "running" ? "Pause" : "Resume"}
              </button>
              <HoldButton
                className="ab-timer-end"
                size="lg"
                holdTime={1500}
                backgroundColor="#1c1c20"
                fillColor="#ff2a55"
                textColor="#f5f5f5"
                fillTextColor="#ffffff"
                doneLabel="Stopped"
                disabled={!ready}
                onHold={timer.stop}
              >
                Hold to end session
              </HoldButton>
            </>
          )}
        </div>
        {sw !== null && split !== null ? (
          <div className="ab-learn-split" data-paused={timer.status === "paused" ? "true" : undefined}>
            <div className="ab-learn-bar" aria-hidden="true">
              {sw.sides.map((path) => (
                <i key={path} style={{ flexGrow: Math.max(split[path] ?? 0, 1), background: sideColour(path, sw.colour) }} />
              ))}
            </div>
            <p>{timer.status === "paused" ? "Resume to switch \u00b7 " + splitLine : splitLine}</p>
          </div>
        ) : null}
      </div>
      {timer.comeback === null ? null : <Comeback line={timer.comeback.line} onGone={timer.clearComeback} />}
      {timer.milestone === null ? null : (
        <Milestone line={timer.milestone.line} earlier={timer.milestone.earlier} onGone={timer.clearMilestone} />
      )}
      <OathPanel phase={oath} onPhase={setOath} blocked={timer.stopAlert !== null} />
      {timer.stopAlert === null ? null : (
        <StopAlert
          line={timer.stopAlert.line}
          canGoBack={timer.stopAlert.canGoBack}
          disabled={!ready}
          note={alertNote}
          onDone={timer.end}
          onGoBack={timer.goBack}
        />
      )}
    </main>
  )
}
// AB:TIMER.SCREEN:END
