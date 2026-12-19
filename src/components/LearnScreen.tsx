import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react"
import { flushSync } from "react-dom"
import LearnItemCard, { LearnGatePage, type CardEnter, type CardLearn, type GateLearn } from "@/components/LearnItemCard"
import LearnScene from "@/components/LearnScene"
import LearnTitle from "@/components/LearnTitle"
import SpotGlow from "@/components/SpotGlow"
import { SUBJECT_COLOURS, type SubjectId } from "@/data/learn/subjectColours"
import { curtainWay, placeKind, playCurtain, type CurtainRun } from "@/lib/gateCurtain"
import { gateCard, itemCard } from "@/lib/learnCard"
import { HUB_EFFECT, SUBJECT_EFFECT } from "@/lib/learnEffects"
import { hasGateDoc } from "@/lib/learnGateDoc"
import { prefersReducedMotion } from "@/lib/learnMotion"
import { LEARN_INDEX, NO_FACTS, itemStatus, learnTimeTotals, type LearnFacts, type LearnIndex } from "@/lib/learnRules"
import { buttonMode, type ButtonAction } from "@/lib/learnStart"
import { HOME_SCENE_COLOUR, type SceneId } from "@/lib/learnScenes"
import { canMove, cardMove, enterOf, nameForMove, playMove, unnameForMove } from "@/lib/learnTransition"
import {
  guideOrder,
  hubTiles,
  resolveGuideAddress,
  subjectView,
  tierClosedMessage,
  tierTabs,
  type HubTile,
  type SubjectView,
  type TierTab,
} from "@/lib/learnView"
import { LITE_LEVEL, type LiteLevel } from "@/lib/lite"
import { guideHash, parseAddress, type GuideAddress } from "@/lib/screens"
import { localDay } from "@/lib/timerMaths"
import { useLearnSpotlight } from "@/lib/useLearnSpotlight"
import type { LearnControls } from "@/lib/useLearnState"
import type { LearnTimeUse } from "@/lib/useLearnTimeUse"
import "../learn.css"

// AB:LEARN.SUBJECT:START
// The subject view of the Learn screen (Packet 12B, DECISIONS_LEARN.md section 16): the way back, the caption, the big name of the subject, and for each region its heading with the count, a thin bar, the idea line and a grid of item tiles.
// Read only. Every item tile is a real link to its own address (#guide/python/PY-14); the address opens the item card (Packet 12B2, LearnItemCard.tsx) in place of this page, and the tile it came from gets the keyboard back when the card is closed.
// A state is an attribute that the css reads (data-done, data-all), never a computed class name. See CONNECTIONS.md C77.
// The small helpers that the hub uses too (the accent, the tick) are here, at the top of the first part.
// The look is the part of src/learn.css that has the same tag.
function accent(colour: string): CSSProperties {
  return { "--ab-learn-s": colour } as CSSProperties
}

function CheckBadge() {
  return (
    <span className="ab-learn-bdg" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  )
}

type SubjectPageProps = { view: SubjectView; notice: string | null; backRef: RefObject<HTMLAnchorElement | null> }

function SubjectPage({ view, notice, backRef }: SubjectPageProps) {
  return (
    <div className="ab-learn-page">
      <a ref={backRef} className="ab-learn-back" href={guideHash()}>
        {"\u2190 Subjects"}
      </a>
      <div className="ab-learn-cap ab-learn-above">{`Learn \u00b7 ${view.code}`}</div>
      <LearnTitle key={view.id} text={view.name} effect={SUBJECT_EFFECT[view.id]} />
      <p role="status" className="ab-learn-note">
        {notice ?? ""}
      </p>
      {view.regions.map((region) => (
        <section key={region.key} className="ab-learn-region" aria-labelledby={`ab-learn-r-${region.key}`}>
          <div className="ab-learn-rn">
            <h2 id={`ab-learn-r-${region.key}`} className="ab-learn-rname">
              {region.heading}
            </h2>
            {region.days === null ? null : (
              <span className="ab-learn-cap ab-learn-rdays" data-tone={region.days.tone} data-flick={region.days.flick ?? undefined}>
                <span className="ab-learn-rdt">{region.days.text}</span>
              </span>
            )}
            <span className="ab-learn-cap ab-learn-rcount" data-done={region.finished ? "true" : undefined}>
              {region.count}
            </span>
          </div>
          <div className="ab-learn-pbr" data-all={region.finished ? "true" : undefined}>
            <i style={{ transform: `scaleX(${region.progress})` }} />
          </div>
          <p className="ab-learn-idea">
            {region.idea.map((part, i) =>
              part.code ? (
                <code key={i} className="ab-learn-code">
                  {part.text}
                </code>
              ) : (
                <Fragment key={i}>{part.text}</Fragment>
              ),
            )}
          </p>
          <div className="ab-learn-grid">
            {region.items.map((item) => (
              <a
                key={item.id}
                className="ab-learn-tile ab-learn-item"
                href={guideHash(view.id, item.id)}
                data-spot="tilt"
                data-item={item.id}
                data-done={item.done ? "true" : undefined}
                aria-label={item.done ? `${item.code} ${item.title}, finished` : undefined}
              >
                <span className="ab-learn-tc">{item.code}</span>
                <span className="ab-learn-tname">{item.title}</span>
                {item.done ? <CheckBadge /> : null}
                <SpotGlow />
              </a>
            ))}
            <a
              key={region.gate.tag}
              className="ab-learn-tile ab-learn-item ab-learn-gate"
              href={region.gate.href}
              data-spot="tilt"
              data-item={region.gate.tag}
              data-gate={region.gate.status}
              aria-label={`Gate ${region.gate.tag} ${region.gate.title}, ${region.gate.status}${region.gate.reason === null ? "" : `, ${region.gate.reason}`}`}
            >
              <span className="ab-learn-tc">{region.gate.tag}</span>
              <span className="ab-learn-tname">{region.gate.title}</span>
              {region.gate.reason === null ? null : <span className="ab-learn-tline">{region.gate.reason}</span>}
              {region.gate.status === "passed" ? <CheckBadge /> : null}
              <SpotGlow />
            </a>
          </div>
        </section>
      ))}
    </div>
  )
}
// AB:LEARN.SUBJECT:END

// AB:LEARN.HUB:START
// The hub of the Learn screen: the caption, the big word Subjects, the six tier tabs, the line of words and one tile per subject.
// Only Tier 1 is open and selected. A closed tier is a tab with aria-disabled="true" and a lock: a tap shakes it (not with less motion) and says "Tier n is closed. It opens only when you say so." on the line of words under the tabs, which also carries the notice of a wrong address. The message of a closed tier takes the place of the notice.
// A mouse or a pen resting on a subject tile asks the screen to show that subject's scene behind the hub (onPreview); a finger never does. Leaving the grid ends it, and so does leaving the hub: the pointer never gets to say it left when a tile is opened.
// Each subject tile sets its own accent (and carries data-accent, CONNECTIONS.md C76) and holds the glow as its last child. See CONNECTIONS.md C77.
const SHAKE: Keyframe[] = [
  { transform: "none" },
  { transform: "translateX(-6px)" },
  { transform: "translateX(5px)" },
  { transform: "translateX(-3px)" },
  { transform: "none" },
]
const SHAKE_MS = 320
const NOTE_FADE_MS = 250

function Lock() {
  return (
    <svg
      className="ab-learn-lock"
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

type HubPageProps = { tabs: TierTab[]; tiles: HubTile[]; notice: string | null; onPreview: (id: SubjectId | null) => void }

function HubPage({ tabs, tiles, notice, onPreview }: HubPageProps) {
  // The last tap on a closed tier. Every tap makes a new object, so the line of words fades in again even for the same tier.
  const [tap, setTap] = useState<{ n: number } | null>(null)
  const noteRef = useRef<HTMLParagraphElement>(null)

  // Leaving the hub (a tile was opened) ends the preview: the pointer never gets to say it left.
  useEffect(() => () => onPreview(null), [onPreview])

  useEffect(() => {
    const note = noteRef.current
    if (tap === null || note === null || prefersReducedMotion() || typeof note.animate !== "function") return
    note.animate([{ opacity: 0 }, { opacity: 1 }], { duration: NOTE_FADE_MS })
  }, [tap])

  const onClosedTier = (event: ReactMouseEvent<HTMLButtonElement>, n: number): void => {
    const button = event.currentTarget
    if (!prefersReducedMotion() && typeof button.animate === "function") button.animate(SHAKE, { duration: SHAKE_MS, easing: "cubic-bezier(.23,1,.32,1)" })
    setTap({ n })
  }

  const onEnter = (event: ReactPointerEvent<HTMLAnchorElement>, id: SubjectId): void => {
    if (event.pointerType !== "touch") onPreview(id)
  }

  return (
    <div className="ab-learn-page">
      <div className="ab-learn-cap">Learn</div>
      <LearnTitle text="Subjects" effect={HUB_EFFECT} />
      <div className="ab-learn-tiers" role="tablist" aria-label="Tiers">
        {tabs.map((tab) =>
          tab.open ? (
            <button key={tab.n} type="button" role="tab" className="ab-learn-tier" aria-selected="true" data-done={tab.finished ? "true" : undefined}>
              <span>{tab.label}</span>
              <small>{tab.count}</small>
              <i className="ab-learn-tpg" style={{ transform: `scaleX(${tab.progress})` }} />
            </button>
          ) : (
            <button
              key={tab.n}
              type="button"
              role="tab"
              className="ab-learn-tier"
              aria-selected="false"
              aria-disabled="true"
              data-tier={tab.n}
              onClick={(event) => onClosedTier(event, tab.n)}
            >
              <Lock />
              <span>{tab.label}</span>
              <small>{tab.count}</small>
            </button>
          ),
        )}
      </div>
      <p ref={noteRef} role="status" className="ab-learn-note">
        {tap !== null ? tierClosedMessage(tap.n) : (notice ?? "")}
      </p>
      <div className="ab-learn-grid" onPointerLeave={() => onPreview(null)}>
        {tiles.map((tile) => (
          <a
            key={tile.id}
            className="ab-learn-tile ab-learn-subj"
            href={guideHash(tile.id)}
            data-spot="tilt"
            data-accent=""
            data-subject={tile.id}
            data-done={tile.finished ? "true" : undefined}
            style={accent(tile.colour)}
            onPointerEnter={(event) => onEnter(event, tile.id)}
          >
            <span className="ab-learn-tc">{tile.code}</span>
            <span className="ab-learn-tname">{tile.name}</span>
            <span className="ab-learn-tline">{tile.line}</span>
            <i className="ab-learn-spg" style={{ transform: `scaleX(${tile.progress})` }} />
            {tile.finished ? <CheckBadge /> : null}
            <SpotGlow />
          </a>
        ))}
      </div>
    </div>
  )
}
// AB:LEARN.HUB:END

// AB:LEARN.SCREEN:START
// The Learn screen of the Guide (Packet 12B, chunk 5; the item card, Packet 12B2): ONE <main> that is the scroller of the whole screen, with the moving picture first (z-index 0) and then the page, the hub, a subject or an item card (z-index 1). There is no top bar: the Learn | Prove switch was taken out on 30 Nov 2026 (owner's request, so the card has the room); the trip of Prove is still in GuideScreen, only nothing here asks for it now. Read only: the facts are NO_FACTS until the database arrives (12C, 12D), and nothing here calls it.
// Everything is a function of the page address (the words after #guide, given as `address`): resolveGuideAddress (src/lib/learnView.ts) says which place opens and what notice goes with it, and it never throws.
//  - What is SHOWN follows the address but is kept apart from it (`shown`): when a card opens or closes, the change is played as a move from the pressed tile to the title tile of the card and back (src/lib/learnTransition.ts, CONNECTIONS.md C79); the picture of the new place is taken inside that move. A change between a gate that has a document (a paper page) and any dark place (the hub, a subject, an item card) is played as the CURTAIN instead (src/lib/gateCurtain.ts, CONNECTIONS.md C97, Packet F3f): the screen blurs, fades to the paper (or back to dark), the new page is put on the screen under it once everything it needs has been loaded, and the curtain lifts. That takes in the tile of a gate, the arrow of the last card, an address typed in, Back, Escape and the browser's Back; it is played only where a move is played. Every other change (hub to subject, a step to the next item, gate to gate, a browser with no view transitions, less motion) is shown at once, in the same frame as the address. A second change while a curtain waits is not lost (the curtain shows the newest address); one that comes after the page is on the screen ends the curtain at once.
//  - The address in the page: while the page address still starts with #guide and is not the exact form (Python, py-14, a place that does not exist), it is replaced by the exact one with replaceState, so no step is added to the history. That is read from the address itself, not from what is shown.
//  - Where the page starts: the scroller goes to the top at every new subject, every card and when the hub comes back. When a card is closed the tile of the item just left is scrolled to the middle (at once, never smooth: it is inside the move) and gets the keyboard.
//  - The keyboard: a subject opens with the keyboard on its way back, a card opens with it on its own way back (and a step keeps it on the arrow that was used), the hub that comes back puts the keyboard on the tile of the subject just left, and Escape goes one place up: card to subject, subject to hub (not while the trip of Prove runs).
//  - The picture behind: the hub shows the scene "home"; a mouse resting on a subject tile shows that subject's scene instead; a subject and its cards show their own. The more is finished, the brighter.
//  - The trip of Prove (GuideScreen, chunk 6: TV off, black hold, TV on): this screen has no button for it now (the switch was taken out, DECISIONS_LEARN.md 19r), so `onProve` is accepted and not used until the owner says where the trip is asked from; while `proving` is true Escape is off.
// The glow and tilt of the tiles come from ONE listener on the root (useLearnSpotlight). The look is the part of src/learn.css that has the same tag. See CONNECTIONS.md C75, C76, C77 and C79.
export type LearnScreenProps = {
  address: GuideAddress
  onProve: () => void
  proving?: boolean
  lite?: LiteLevel // the lite level of the page when it is not given
  index?: LearnIndex
  facts?: LearnFacts
  learn?: LearnControls | null // the state of the database (useLearnState, mounted once in GuideScreen); when given, its facts are the facts and the item card can Start, End and Undo
  today?: string | null // the day of today (2026-12-10) for the days tag of a region; when it is not given, the server day of learn in the time zone of the device, and none without learn
  timeUse?: LearnTimeUse | null // the logged time (useLearnTimeUse, mounted once in GuideScreen); null or not given: the time is not known, so the card says only the range and End never warns
}

type Shown = { address: GuideAddress; enter: CardEnter }

function sameAddress(a: GuideAddress, b: GuideAddress): boolean {
  return a.subject === b.subject && a.item === b.item
}

// A little ahead of a press (Packet F3f, the plan's O5): ONE set of listeners on the root of the screen, none per tile, for any link whose address names a gate that has a document (the tile of a gate on a subject page, the arrow of the last card of a region).
// A mouse or a pen that rests on it for INTENT_HOVER_MS, a finger or a button that goes down on it, the keyboard that arrives on it: LearnGatePage.prefetch(tag) asks for the text of that gate and the three pieces every gate shares, never its scene, and nothing at all on data-saver (LearnItemCard.tsx decides that). A touch screen has no hover, so a touch never starts the wait.
const INTENT_HOVER_MS = 80

// The tag of the gate (with a document) that the link under the target leads to, or null.
function gateOfLink(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null
  const link = target.closest("a[href]")
  if (link === null) return null
  const item = parseAddress(link.getAttribute("href") ?? "").guide.item
  return item !== null && hasGateDoc(item) ? item : null
}

function useGateIntent(rootRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = rootRef.current
    if (root === null) return undefined
    let timer = 0
    let waiting: string | null = null // the gate the mouse is resting on (its wait is running, or has run)
    const stop = (): void => {
      window.clearTimeout(timer)
      waiting = null
    }
    const onOver = (event: PointerEvent): void => {
      const tag = event.pointerType === "touch" ? null : gateOfLink(event.target)
      if (tag === waiting) return // still on the same link (the pointer crossed one of its children)
      stop()
      if (tag === null) return
      waiting = tag
      timer = window.setTimeout(() => LearnGatePage.prefetch(tag), INTENT_HOVER_MS)
    }
    const onNow = (event: Event): void => {
      const tag = gateOfLink(event.target)
      if (tag !== null) LearnGatePage.prefetch(tag)
    }
    root.addEventListener("pointerover", onOver)
    root.addEventListener("pointerleave", stop)
    root.addEventListener("pointerdown", onNow)
    root.addEventListener("focusin", onNow)
    return () => {
      stop()
      root.removeEventListener("pointerover", onOver)
      root.removeEventListener("pointerleave", stop)
      root.removeEventListener("pointerdown", onNow)
      root.removeEventListener("focusin", onNow)
    }
  }, [rootRef])
}

// The day of today for the days tag: the server's clock (learn.serverNowMs, the phone's clock is not trusted) turned into a calendar day in the time zone of the device. null when
// there is no learn state yet, no server time, or no time zone: the tag is then not drawn.
function learnToday(learn: LearnControls | null): string | null {
  if (learn === null) return null
  const now = learn.serverNowMs()
  if (now === null) return null
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    return typeof zone === "string" && zone !== "" ? localDay(now, zone) : null
  } catch {
    return null
  }
}

export default function LearnScreen({
  address,
  proving = false,
  lite,
  index = LEARN_INDEX,
  facts: givenFacts = NO_FACTS,
  learn = null,
  today: givenToday,
  timeUse = null,
}: LearnScreenProps) {
  const facts = learn === null ? givenFacts : learn.facts
  // useLearnState gives a new learn object at every render, and it renders again when the state is read again (the page comes back to the front), so a new day shows without a reload.
  const today = useMemo(() => (givenToday !== undefined ? givenToday : learnToday(learn)), [givenToday, learn])
  const sessions = timeUse === null ? null : timeUse.sessions
  // Null until the logged time has been read (and again after a read that failed): null is NOT 0, so a time that is not known is never said as "No time logged".
  const timeTotals = useMemo(() => (sessions === null ? null : learnTimeTotals(index, sessions)), [index, sessions])
  const rootRef = useRef<HTMLElement>(null)
  const backRef = useRef<HTMLAnchorElement>(null)
  const lastPlace = useRef<{ subject: SubjectId | null; item: string | null }>({ subject: null, item: null })
  const [preview, setPreview] = useState<SubjectId | null>(null)
  const [shown, setShown] = useState<Shown>({ address, enter: "open" })
  const shownRef = useRef(shown)
  const latest = useRef(address)
  const curtain = useRef<CurtainRun | null>(null) // the curtain that is playing now (src/lib/gateCurtain.ts), or null

  const resolvedAddress = useMemo(() => resolveGuideAddress(address, index), [address, index])
  const resolved = useMemo(() => resolveGuideAddress(shown.address, index), [shown.address, index])
  const tabs = useMemo(() => tierTabs(index, facts), [index, facts])
  const tiles = useMemo(() => hubTiles(index, facts), [index, facts])
  const subjectId = resolved.view === "subject" ? resolved.subject : null
  const itemId = resolved.view === "subject" ? resolved.item : null
  const view = useMemo(() => (subjectId === null ? null : subjectView(subjectId, index, facts, today)), [subjectId, index, facts, today])
  const card = useMemo(() => (subjectId === null || itemId === null ? null : itemCard(subjectId, itemId, index, facts)), [subjectId, itemId, index, facts])
  const gate = useMemo(
    () => (subjectId === null || itemId === null || card !== null ? null : gateCard(subjectId, itemId, index, facts)),
    [subjectId, itemId, card, index, facts],
  )

  // What the card needs to Start, End and Undo (Packet B2). The mode is the status of the item; the three actions are the three writes (Start with the region of the item); the lock runs on the server clock.
  // The first-pass time comes from the logged time (learnTimeTotals): null while it is not known (the card says the range alone and End does not warn), a number once it has been read.
  // That number is 0 until a timer session carries a learn label (Packet C), so then every End warns "No time logged" once: true, not a bug.
  const cardLearn: CardLearn | null = (() => {
    if (learn === null || card === null) return null
    const entry = index.items.get(card.id)
    if (entry === undefined) return null
    const row = learn.state.items.find((r) => r.id === card.id)
    // One line for each action. "undo" is Undo Done (a hold on a finished item); "undo-start" is Undo a Start (six taps on a started item, Packet C1c): they are two different writes.
    const onAction = (action: ButtonAction) => {
      switch (action) {
        case "start-own":
        case "start-co":
          return learn.start(card.id, entry.regionKey)
        case "end":
          return learn.done(card.id)
        case "undo-start":
          return learn.undoStart(card.id)
        case "undo":
          return learn.undo(card.id)
      }
    }
    return {
      mode: buttonMode(itemStatus(index, card.id, facts)),
      startedAtMs: row?.startedAtMs ?? null,
      firstPassSeconds: timeTotals === null ? null : (timeTotals.byItem[card.id] ?? 0),
      source: timeTotals === null ? null : (timeTotals.bySource[card.id] ?? { coursera: 0, own: 0, other: 0 }),
      ready: learn.loaded,
      problem: learn.problem,
      serverNowMs: learn.serverNowMs,
      onAction,
    }
  })()

  // What the gate page needs to PASS the gate (Packet D, DECISIONS_LEARN.md 19u): one write, the tag of the gate. A page with no database (learn null) is read only: no Pass button.
  const gateLearn: GateLearn | null = gate === null || learn === null ? null : { ready: learn.loaded, problem: learn.problem, onPass: () => learn.gatePass(gate.id) }

  useLearnSpotlight(rootRef)
  useGateIntent(rootRef)

  // A loose address is replaced by the exact one, but only while the page is still on the Guide.
  useEffect(() => {
    const here = window.location.hash
    if (here.startsWith("#guide") && here !== resolvedAddress.hash) window.history.replaceState(null, "", resolvedAddress.hash)
  }, [address, resolvedAddress.hash])

  // The address changed: show the new place. A change between a gate that has a document (paper) and any dark place gets the curtain (blur, fade, content on top: src/lib/gateCurtain.ts, Packet F3f); a card that opens or closes is played as a move (the picture of the new place is taken inside it); everything else is shown at once.
  useLayoutEffect(() => {
    latest.current = address
    const now = shownRef.current
    if (sameAddress(now.address, address)) return
    // A curtain that has not put its page on the screen yet will put the NEWEST address there when it does (it reads latest, and finds out then that the place is the one already shown, if it came back), so there is nothing to do but note the address above.
    // One that has put its page on the screen is finished at once (taken away, the arrival let go), and this change starts as any other.
    const playing = curtain.current
    if (playing !== null) {
      if (!playing.applied()) return
      playing.finishNow()
    }
    const from = resolveGuideAddress(now.address, index)
    const to = resolveGuideAddress(address, index)
    const move = cardMove(from, to)
    // Always the newest address: a second change that comes while the first move is still waiting is not lost.
    const apply = (): void => {
      const next: Shown = { address: latest.current, enter: enterOf(move) }
      shownRef.current = next
      setShown(next)
    }
    const root = rootRef.current
    const reduced = prefersReducedMotion()
    // The curtain is played where a move is played (a browser with view transitions, and not with less motion), and takes the place of the tile move: no view transition is started for a change that gets it.
    // Its apply runs later, from a timer (flushSync is allowed there, not in this effect): it shows the newest address, or says that there was nothing to show.
    const way = curtainWay(from, to, hasGateDoc)
    if (root !== null && way !== null && canMove(document, reduced)) {
      const run: CurtainRun = playCurtain({
        way,
        root,
        lite: lite ?? LITE_LEVEL,
        ready: to.view === "subject" && to.item !== null && way === "open" ? LearnGatePage.ready(to.item) : null,
        apply: () => {
          const target = latest.current
          const shownNow = shownRef.current.address
          if (sameAddress(shownNow, target)) return false
          const next: Shown = { address: target, enter: enterOf(cardMove(resolveGuideAddress(shownNow, index), resolveGuideAddress(target, index))) }
          // The note of what is shown moves only when the page IS on the screen: if putting it there fails, the next change is judged from the place that really is shown.
          flushSync(() => setShown(next))
          shownRef.current = next
          return true
        },
        onDone: () => {
          if (curtain.current === run) curtain.current = null
        },
      })
      curtain.current = run
      return
    }
    // flushSync may not run inside this effect, only inside the move (the browser calls that later), so a move that cannot be played is shown the plain way, here and now.
    if (root === null || move === null || move.kind === "step" || !canMove(document, reduced)) {
      apply()
      return
    }
    if (move.kind === "open") {
      const tile = root.querySelector<HTMLElement>(`[data-item="${move.item}"]`)
      if (tile === null) {
        apply()
        return
      }
      nameForMove(tile)
      playMove(
        document,
        reduced,
        () => {
          unnameForMove(tile)
          flushSync(apply)
          nameForMove(root.querySelector<HTMLElement>(".ab-learn-ctitle"))
        },
        () => {
          unnameForMove(tile)
          unnameForMove(root.querySelector<HTMLElement>(".ab-learn-ctitle"))
        },
      )
      return
    }
    // close: the title tile of the card goes back into the tile of the item it showed
    const hero = root.querySelector<HTMLElement>(".ab-learn-ctitle")
    if (hero === null) {
      apply()
      return
    }
    nameForMove(hero)
    let tile: HTMLElement | null = null
    playMove(
      document,
      reduced,
      () => {
        unnameForMove(hero)
        flushSync(apply)
        tile = root.querySelector<HTMLElement>(`[data-item="${move.item}"]`)
        nameForMove(tile)
      },
      () => {
        unnameForMove(hero)
        unnameForMove(tile)
      },
    )
  }, [address, index, lite])

  // The screen is going away: a curtain that is still playing is stopped, and puts nothing on the screen.
  useEffect(
    () => () => {
      curtain.current?.cancel()
    },
    [],
  )

  // Where the page starts and where the keyboard goes, each time the place that is SHOWN changes (also inside a move, because flushSync runs this before the new picture is taken).
  useLayoutEffect(() => {
    const before = lastPlace.current
    lastPlace.current = { subject: subjectId, item: itemId }
    const root = rootRef.current
    if (root === null) return
    if (itemId !== null) {
      root.scrollTop = 0
      let keep: HTMLElement | null = null
      if (before.subject === subjectId && before.item !== null) {
        const from = guideOrder(index, before.item)
        const to = guideOrder(index, itemId)
        keep = root.querySelector<HTMLElement>(`a[data-step="${to > from ? "next" : "prev"}"]`)
      }
      ;(keep ?? backRef.current)?.focus({ preventScroll: true })
      return
    }
    if (subjectId !== null) {
      const left = before.subject === subjectId && before.item !== null ? root.querySelector<HTMLElement>(`[data-item="${before.item}"]`) : null
      if (left !== null) {
        if (typeof left.scrollIntoView === "function") left.scrollIntoView({ block: "center", behavior: "auto" })
        left.focus({ preventScroll: true })
        return
      }
      root.scrollTop = 0
      backRef.current?.focus({ preventScroll: true })
      return
    }
    root.scrollTop = 0
    if (before.subject !== null) root.querySelector<HTMLElement>(`[data-subject="${before.subject}"]`)?.focus({ preventScroll: true })
  }, [subjectId, itemId, index])

  // Escape goes one place up: card to subject, subject to hub.
  useEffect(() => {
    if (subjectId === null || proving) return undefined
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") window.location.hash = itemId === null ? guideHash() : guideHash(subjectId)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [subjectId, itemId, proving])

  // The picture behind the page.
  let scene: SceneId = "home"
  let colour = HOME_SCENE_COLOUR
  let fraction = tabs[0]?.progress ?? 0
  if (view !== null) {
    scene = view.id
    colour = SUBJECT_COLOURS[view.id]
    fraction = view.total === 0 ? 0 : view.done / view.total
  } else {
    const previewed = preview === null ? undefined : tiles.find((t) => t.id === preview)
    if (previewed !== undefined) {
      scene = previewed.id
      colour = previewed.colour
      fraction = previewed.progress
    }
  }

  // Behind the page of a gate that has a document nothing of the picture can be seen (the paper covers the whole window), so the picture stands still, as at lite level 2 (one still picture, no loop), for as long as such a gate is shown; it moves again when a dark place comes back, and that happens under the curtain (Packet F3f, the plan's O2).
  const behindPaper = placeKind(resolved, hasGateDoc) === "paper"

  return (
    <main ref={rootRef} className="ab-learn" data-accent="" aria-label="Learn" style={view === null ? undefined : accent(SUBJECT_COLOURS[view.id])}>
      <LearnScene scene={scene} colour={colour} fraction={fraction} lite={behindPaper ? 2 : lite} />
      {view === null ? (
        <HubPage tabs={tabs} tiles={tiles} notice={resolved.notice} onPreview={setPreview} />
      ) : card !== null ? (
        <LearnItemCard key={card.id} card={card} backRef={backRef} enter={shown.enter} learn={cardLearn} />
      ) : gate !== null ? (
        <LearnGatePage key={gate.id} gate={gate} backRef={backRef} enter={shown.enter} learn={gateLearn} />
      ) : (
        <SubjectPage view={view} notice={resolved.notice} backRef={backRef} />
      )}
    </main>
  )
}
// AB:LEARN.SCREEN:END
