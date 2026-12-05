import { Fragment } from "react"
import type { GateDoc } from "@/data/learn/gates/gateDoc"
import type { GateCard } from "@/lib/learnCard"
import { guideHash } from "@/lib/screens"
import "@/learnGateHero.css"

// AB:LEARN.GATE-HERO:START
// The head of a gate page that has the paper look (Packet F2): a pill with the gate's badge, its region and its name, the big title with a band under each word, and what the gate USES. It replaces the dark title tile of the other gates, and it is loaded only for a gate that has a look (React.lazy in LearnItemCard.tsx), with its own css (src/learnGateHero.css).
// What the gate USES is shown twice on purpose, as Hari asked (3 Dec 2026): the item ids that the gate document names (PY-39 ...) in dark pills, and the concept words of the region task (tolerance, math.isclose ...) in outlined pills. A word that is itself an item id is not shown a second time. An id is a link to its item.
// There is NO line with the time or the "hard version / region / tag" words under the title: the owner does not want a time claim there (a gate can take more or less time than the seed says), and the pill already holds the region and the tag.
// The title is plain words in one span each (the band is the background of the span; only PYG-10 has the band and its small side padding, the token --ab-gp-wpad), not the per-letter title of the item cards; the words rise in once, in css only, and not at all when the page is opened by a step (data-enter) or with reduced motion.
type HeroProps = { gate: GateCard; doc: GateDoc | null; title: string; badge: string }

const ID_SHAPE = /^[A-Z]{2}-\d+$/

export default function LearnGateHero({ gate, doc, title, badge }: HeroProps) {
  const words = title.split(" ").filter((w) => w !== "")
  const ids = doc === null ? [] : doc.uses.filter((id) => ID_SHAPE.test(id))
  const concepts = gate.uses.filter((use) => !ids.includes(use.label))
  return (
    <header className="ab-gh" aria-label="This gate">
      <p className="ab-gh-eye">
        {badge === "" ? null : <span className="ab-gh-badge">{badge}</span>}
        {badge === "" ? null : " "}
        <span className="ab-gh-reg">{doc === null ? gate.regionKey : doc.region}</span>{" "}
        <span className="ab-gh-eyet">
          {`${gate.regionName}: hard gate (`}
          <span className="ab-gh-tag">{gate.id}</span>
          {")"}
        </span>
      </p>
      <h1 className="ab-gh-title">
        {words.map((word, i) => (
          <Fragment key={i}>
            {i === 0 ? null : " "}
            <span className="ab-gh-w" style={{ ["--ab-gh-i" as string]: i }}>
              {word}
            </span>
          </Fragment>
        ))}
      </h1>
      {ids.length === 0 && concepts.length === 0 ? null : (
        <div className="ab-gh-uses">
          <span className="ab-gh-cap">Uses</span>
          {ids.map((id) => (
            <a key={id} className="ab-gh-chip" data-kind="id" href={guideHash(gate.subject, id)}>
              {id}
            </a>
          ))}
          {concepts.map((use, i) => {
            const text = use.parts.map((part, p) =>
              part.code ? (
                <code key={p} className="ab-gh-code">
                  {part.text}
                </code>
              ) : (
                <Fragment key={p}>{part.text}</Fragment>
              ),
            )
            return use.href === null ? (
              <span key={i} className="ab-gh-chip" data-kind="word">
                <span>{text}</span>
              </span>
            ) : (
              <a key={i} className="ab-gh-chip" data-kind="word" href={use.href}>
                <span>{text}</span>
              </a>
            )
          })}
        </div>
      )}
    </header>
  )
}
// AB:LEARN.GATE-HERO:END
