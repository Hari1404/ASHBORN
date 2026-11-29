import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react"
import { SCRAMBLE_TICK_MS, effectPlan, scrambleShown, type EffectKind, type EffectPlan } from "@/lib/learnEffects"
import { prefersReducedMotion } from "@/lib/learnMotion"
import "../learn.css"

// AB:LEARN.TITLE:START
// The big title of the Learn screen ("Subjects" on the hub, the name of the subject in a subject), drawn letter by letter so each subject can have its own way for the letters to arrive (src/lib/learnEffects.ts says which effect and when; this file plays it).
// The title is ONE heading. Its name for a screen reader is the whole text (aria-label); the words and the letters inside are hidden from a screen reader, so it never reads letter by letter. A space between two words stays a real space, so a long title wraps between words and never inside one.
//  - blur, rise, drop, skew, pop: every letter plays two pictures with Element.animate (the first picture holds while the letter waits for its turn, the last is the normal look).
//  - type: every letter is invisible until its turn (a one step animation), and a cursor blinks after the last letter.
//  - scramble: the letters show random glyphs and settle one after the other. The glyphs are kept in state and change every SCRAMBLE_TICK_MS until all have settled.
//  - With reduced motion, or in a browser with no Element.animate (the tests), the title is simply shown.
//  - still: the title is shown at once with no effect (the item card uses it when a person steps from one item to the next, a thing done again and again).
// The effect starts in a layout effect, before the browser paints, so the whole word is never seen for one frame before its letters hide. A new text, a new effect or a new start delay plays it again; the plan (and its random starts for pop) is made once for as long as those stay the same.
// The look (a gradient on each letter, the cursor, the size) is the css with the same tag in learn.css.
export type LearnTitleProps = {
  text: string
  effect: EffectKind
  baseMs?: number // the effect starts this long after the title is shown
  still?: boolean // show the title at once, with no effect
}

type Scrambled = { forPlan: EffectPlan; words: string[][] }

export default function LearnTitle({ text, effect, baseMs = 0, still = false }: LearnTitleProps) {
  const [reduced] = useState(prefersReducedMotion)
  const plan = useMemo(() => effectPlan(effect, text, { reduced: reduced || still, baseMs }), [effect, text, reduced, still, baseMs])
  const rootRef = useRef<HTMLHeadingElement>(null)
  const [scrambled, setScrambled] = useState<Scrambled | null>(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (root === null) return undefined

    if (plan.mode === "animate" || plan.mode === "type") {
      const running: Animation[] = []
      root.querySelectorAll<HTMLElement>("[data-letter]").forEach((letter, i) => {
        if (typeof letter.animate !== "function") return
        const delay = plan.delays[i] ?? 0
        if (plan.mode === "type") {
          // Hidden until its turn, then simply normal. (A one millisecond step animation with fill "both" left most letters hidden for good.)
          running.push(letter.animate([{ opacity: 0 }, { opacity: 0 }], { duration: delay }))
          // The cursor sits behind the letter that was typed last: its box shows the cursor for one step (the css draws it).
          running.push(letter.animate([{ "--ab-learn-cur": 1 }, { "--ab-learn-cur": 1 }], { delay, duration: plan.stepMs }))
        } else {
          running.push(letter.animate([...plan.frames], { duration: plan.durationMs, delay, easing: plan.easing, fill: "backwards" }))
        }
      })
      if (plan.mode === "type") {
        // The cursor after the last letter stays hidden until the typing is done, then it blinks.
        const cursor = root.querySelector<HTMLElement>(".ab-learn-cursor")
        const typedAt = plan.delays.length === 0 ? 0 : Math.max(...plan.delays) + plan.stepMs
        if (cursor !== null && typeof cursor.animate === "function") running.push(cursor.animate([{ opacity: 0 }, { opacity: 0 }], { duration: typedAt }))
      }
      return () => running.forEach((animation) => animation.cancel())
    }

    if (plan.mode === "scramble") {
      const start = performance.now()
      const tick = (): void => {
        const elapsed = performance.now() - start
        let done = true
        let from = 0
        const words = plan.words.map((word) => {
          const result = scrambleShown(word, plan.settleAt.slice(from, from + word.length), elapsed)
          from += word.length
          if (!result.done) done = false
          return result.shown
        })
        if (done) {
          window.clearInterval(timer)
          setScrambled(null)
        } else {
          setScrambled({ forPlan: plan, words })
        }
      }
      const timer = window.setInterval(tick, SCRAMBLE_TICK_MS)
      tick()
      return () => window.clearInterval(timer)
    }

    return undefined
  }, [plan])

  // Glyphs that belong to an older plan (the text changed while scrambling) are never shown.
  const words = scrambled !== null && scrambled.forPlan === plan ? scrambled.words : plan.words

  return (
    <h1 ref={rootRef} className="ab-learn-title" aria-label={text} data-effect={plan.mode}>
      {words.map((word, w) => (
        <Fragment key={w}>
          {w > 0 ? " " : null}
          <span className="ab-learn-word" aria-hidden="true">
            {word.map((letter, l) => (
              <span key={l} className="ab-learn-ch" data-letter="">
                {letter}
              </span>
            ))}
          </span>
        </Fragment>
      ))}
      {plan.mode === "type" ? <span className="ab-learn-cursor" aria-hidden="true" /> : null}
    </h1>
  )
}
// AB:LEARN.TITLE:END
