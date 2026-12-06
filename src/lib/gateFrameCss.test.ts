// The numbers of src/learnGateFrame.css that no other test holds and that cannot be seen in jsdom (Packet F2, DECISIONS_LEARN.md 19y, CONNECTIONS.md C92 and C95): the picture itself is only measured in a browser, so this test reads the file and holds the numbers that the picture rests on.
// Held: the progress line and its marker stop at the SAME distance short of the right edge, and that distance clears the Menu button (its width, the padding of its header, the marker and the halo it throws on paper); the band is under the bar and the Menu button; a page that has the frame draws every section (content-visibility: visible beats the auto of the reading column); less motion switches the thump and the sliding dots off.
// Found by a mutation check (4 Dec 2026): the gap was changed from 130 px to 110 px and every test still passed.
import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { STEP_ANIMATION_GATES } from "@/data/learn/gates/gateNotes"

const read = (file: string): string => readFileSync(file, "utf8").replace(/\r\n/g, "\n")
const frame = read("src/learnGateFrame.css")
const menu = read("src/menu.css")
const learn = read("src/learn.css")
const gate = read("src/learnGate.css")
const paper = read("src/gatePaper.css") // the rules shared by all the paper gates (the Menu button's halo moved here from gateTheme10.css when the other ten gates got their look, Packet F3)

// The declarations of the first rule whose selector is exactly `selector` (a rule with no nested block).
function rule(css: string, selector: string): string {
  const at = css.indexOf(`\n${selector} {\n`)
  if (at < 0) throw new Error("no rule for " + selector)
  const start = at + selector.length + 4
  return css.slice(start, css.indexOf("\n}", start))
}
const num = (text: string, property: string): number => {
  const found = new RegExp(`(?:^|\\n)\\s*${property}: (-?[0-9.]+)(?:px)?;`).exec(text)
  if (found === null) throw new Error("no " + property + " in: " + text)
  return Number(found[1])
}
const specificity = (selector: string): number => (selector.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) ?? []).length

// The Menu button is about 77 px wide (C92, measured: the word Menu at 18 px and its icon); everything else is read from the files.
const MENU_WIDTH = 77
const mark = rule(frame, ".ab-gf-mark")
const line = rule(frame, ".ab-gf-line")
const markWidth = num(mark, "width")
const gapOf = (text: string): number => {
  const found = /\(100% - ([0-9.]+)px\)/.exec(text)
  if (found === null) throw new Error("no (100% - Npx) in: " + text)
  return Number(found[1])
}

describe("the progress line and its marker stop short of the Menu button", () => {
  it("stop at the same distance short of the right edge: the line ends where the marker ends", () => {
    expect(gapOf(line)).toBe(gapOf(mark))
    expect(line).toMatch(/width: calc\(\d+px \+ var\(--ab-gp-p, 0\) \* \(100% - \d+px\)\);/)
    expect(mark).toMatch(/left: calc\(var\(--ab-gp-p, 0\) \* \(100% - \d+px\)\);/)
  })

  it("start the line as wide as the marker, so at the top the line reaches the marker's right edge and no further", () => {
    const base = /width: calc\((\d+)px \+/.exec(line)
    expect(Number(base?.[1])).toBe(markWidth)
  })

  it("leave the marker clear of the Menu button and of the paper halo round it: the button's left edge is 101 px from the window's edge", () => {
    // the header of the Menu button: `padding: 20px 24px`, the second number is the distance from the right edge
    const padding = /padding: (\d+)px (\d+)px;/.exec(rule(menu, ".ab-menu .sm-scope .staggered-menu-header"))
    const buttonEdge = Number(padding?.[2]) + MENU_WIDTH
    expect(buttonEdge).toBe(101)
    const halo = /box-shadow: 0 0 0 (\d+)px #f4f3f0;/.exec(paper.slice(paper.indexOf('sm-toggle[aria-expanded="false"] {')))
    const haloSize = Number(halo?.[1])
    expect(haloSize).toBe(8)
    // the marker's right edge is (gap - marker width) from the window's edge
    expect(gapOf(mark) - markWidth).toBeGreaterThanOrEqual(buttonEdge + haloSize)
  })

  it("keep the marker clear of the back button at the top: 18 px wide, not the 22 px of the target", () => {
    expect(markWidth).toBe(18)
  })
})

describe("the band stands under the bar and the Menu button", () => {
  it("is z-index 20, the bar of the card page is 30 and the Menu button is 40", () => {
    const band = num(rule(frame, ".ab-gf-prog"), "z-index")
    const bar = num(rule(learn, ".ab-learn-cardbar"), "z-index")
    const button = num(rule(menu, ".ab-menu"), "z-index")
    expect(band).toBeLessThan(bar)
    expect(bar).toBeLessThan(button)
    expect([band, bar, button]).toEqual([20, 30, 40])
  })

  it("lets every tap through to what is under it", () => {
    expect(rule(frame, ".ab-gf-prog")).toContain("pointer-events: none;")
  })
})

describe("a page that has the frame draws every section from the start", () => {
  const visible = ".ab-learn-gpage[data-look=\"paper\"] .ab-gate-sec"

  it("sets content-visibility: visible on the sections of a paper page", () => {
    expect(rule(frame, visible)).toContain("content-visibility: visible;")
  })

  it("beats the rule of the reading column that sets auto (three classes against two), whatever the order of the sheets", () => {
    expect(rule(gate, ".ab-gate-sec + .ab-gate-sec")).toContain("content-visibility: auto;")
    expect(specificity(visible)).toBeGreaterThan(specificity(".ab-gate-sec + .ab-gate-sec"))
  })
})

describe("less motion", () => {
  it("switches off the thump of the stamp and the sliding dots of the line", () => {
    const reduce = frame.slice(frame.indexOf("@media (prefers-reduced-motion: reduce) {"))
    expect(reduce).toContain(".ab-gf-line::before")
    expect(reduce).toContain('.ab-gf-stamp[data-fresh="true"]')
    expect(reduce).toContain("animation: none;")
  })
})

// The stamp word (Packet F3, DECISIONS_LEARN.md 19z). The word is 30 px in the target, and in seven of the eleven gates the display font makes it wider than the inner ring of the stamp (98 of its 140 units; BADGED 120, DATED 125, PAIRED 151 ...), so it ran over the ring. Each of those gates now sets --ab-gp-s2 to the biggest whole size at which the word stands at least 2.5 units inside the ring (measured in a browser with compare/scripts/stamps_fit.py, logs/stamps_fit_after_27.log).
// Held here: the shared rule reads the variable with the target's 30 px as the fallback (a gate that sets nothing is as before), and exactly these seven themes set it, each to the measured size. Gates 1, 3, 8 (inside already) and 10 (LEVEL, the approved F2 look, its L's touch the ring) set nothing.
describe("the size of the stamp word", () => {
  const SIZES: ReadonlyArray<readonly [number, number]> = [
    [2, 22],
    [4, 28],
    [5, 21],
    [6, 17],
    [7, 18],
    [9, 24],
    [11, 19],
  ]
  const NONE = [1, 3, 8, 10]
  const theme = (n: number): string => read(`src/gateTheme${n}.css`)
  // A DECLARATION of the variable (it starts a line), not a mention of it in a comment.
  const sets = (css: string): boolean => /^\s*--ab-gp-s2:/m.test(css)

  it("reads --ab-gp-s2 in the shared rule, with 30 px (the target's size) when a gate sets nothing", () => {
    expect(rule(frame, ".ab-gf-s2")).toContain("font: 900 var(--ab-gp-s2, 30px) var(--ab-gp-f1,")
  })

  it.each(SIZES)("gate %i sets --ab-gp-s2 to %i px, a whole size under the 30 px of the target", (n, px) => {
    const found = /--ab-gp-s2: (\d+)px;/.exec(theme(n))
    expect(found, `src/gateTheme${n}.css does not set --ab-gp-s2`).not.toBeNull()
    expect(Number(found?.[1])).toBe(px)
    expect(px).toBeLessThan(30)
    expect(px).toBeGreaterThanOrEqual(12) // a word smaller than this would not be a stamp any more
  })

  it.each(NONE)("gate %i keeps the 30 px: its theme does not set --ab-gp-s2", (n) => {
    expect(sets(theme(n))).toBe(false)
  })

  it("is set in no other sheet of the gates (the paper rules, the frame, the hero, the scenes)", () => {
    for (const file of ["src/gatePaper.css", "src/learnGateHero.css", "src/learnGate.css", "src/gateSceneBase.css", ...Array.from({ length: 11 }, (_, i) => `src/gateScene${i + 1}.css`)]) {
      expect(sets(read(file)), file).toBe(false)
    }
    expect(sets(frame)).toBe(false)
  })

  it("has the helper right: it sees a declaration and not a comment that names the variable", () => {
    expect(sets("  --ab-gp-s2: 22px;")).toBe(true)
    expect(sets("/* the theme sets --ab-gp-s2: the fonts are wide */")).toBe(false)
  })
})

// Found by the owner on his screen (5 Dec 2026, Packet F3b): the badge of every numbered constraint in gates 3 to 8 showed 0, because those themes write `content: counter(n)` and nothing started or stepped the counter n (the preview did it with `ol { counter-reset: n }` and `ol > li { counter-increment: n }`). jsdom cannot draw a counter, so the sheets are read.
describe("the numbered lists of a gate count", () => {
  const sheets = readdirSync("src")
    .filter((name) => /^gate(Paper|Theme\d+)\.css$/.test(name))
    .map((name) => ({ name, css: read("src/" + name) }))
  const used = new Map<string, string[]>() // counter name -> the sheets that draw it
  for (const { name, css } of sheets) {
    for (const found of css.matchAll(/content: counter\(([\w-]+)/g)) used.set(found[1], [...(used.get(found[1]) ?? []), name])
  }
  const list = rule(paper, '.ab-learn-gpage[data-look="paper"] .ab-gate-ol')
  const item = rule(paper, '.ab-learn-gpage[data-look="paper"] .ab-gate-ol > li')

  it("starts and steps every counter that a gate sheet draws (list-item is the browser's own)", () => {
    const own = [...used.keys()].filter((name) => name !== "list-item")
    expect(own).toEqual(["n"])
    for (const name of own) {
      expect(list).toContain(`counter-reset: ${name};`)
      expect(item).toContain(`counter-increment: ${name};`)
    }
  })

  it("is drawn from counter(n) by the themes of gates 3 to 8 and from the browser's list-item by the shared sheet and by the ring of gate 2 (Packet F3e)", () => {
    expect(used.get("n")).toEqual(["gateTheme3.css", "gateTheme4.css", "gateTheme5.css", "gateTheme6.css", "gateTheme7.css", "gateTheme8.css"])
    expect(used.get("list-item")).toEqual(["gatePaper.css", "gateTheme2.css"])
  })
})

describe("the text of gate 6 keeps its brackets", () => {
  it("switches ligatures off, because Manrope turns the (c) of a list into the copyright sign", () => {
    const theme = read("src/gateTheme6.css")
    expect(rule(theme, '.ab-learn-gpage[data-card="PYG-6"] .ab-gate')).toContain("font-variant-ligatures: none;")
  })
})

// Packet F3e (DECISIONS_LEARN.md 19z): the steps of a numbered list wake when they are first seen (class in, set by GateOl in LearnGateReading.tsx) and the notes stand in the margin. What jsdom cannot see and these tests hold: a list that is never armed still draws every step settled; a waiting note is hidden only while its list is armed; the margin is used only above the breakpoint where the shared sheet puts the notes under the text; less motion switches every one of these animations off; every animation the gate sheets name has its keyframes; and the sheets that wake a step are exactly the gates in STEP_ANIMATION_GATES.
describe("the steps of a numbered list and their notes", () => {
  const sheet = (n: number): string => read(`src/gateTheme${n}.css`)
  const f3e = (n: number): string => {
    const css = sheet(n)
    const from = css.indexOf("Packet F3e")
    if (from < 0) throw new Error("no Packet F3e block in gateTheme" + n)
    return css.slice(from, css.indexOf("LOOK:END */", from)) // the end of the tag block of the sheet (spelled in halves here: this file is not a tag block)
  }
  const settledSelector = (n: number, part: string): string => {
    const list = `.ab-learn-gpage[data-card="PYG-${n}"] .ab-gate-ol`
    return `${list}:not([data-armed="true"]) > li${part},\n${list} > li.in${part}`
  }

  it("hides a waiting note only while its list is armed (the shared sheet), so a list that is never armed shows its notes", () => {
    const hide = rule(paper, '.ab-learn-gpage[data-look="paper"] .ab-gate-ol[data-armed="true"] > li:not(.in) > .ab-gate-note')
    expect(hide).toContain("opacity: 0;")
    expect(rule(paper, '.ab-learn-gpage[data-look="paper"] .ab-gate-note')).not.toContain("opacity")
  })
  it("lets no tap fall on a note, and turns it by the variable that the component sets", () => {
    const base = rule(paper, '.ab-learn-gpage[data-look="paper"] .ab-gate-note')
    expect(base).toContain("pointer-events: none;")
    expect(base).toContain("--ab-gp-r: 0deg;")
    expect(base).toContain("rotate: var(--ab-gp-r);")
  })
  it("draws the line to the next number settled in an unarmed list, in gates 3 and 5 to 8", () => {
    for (const n of [3, 5, 6, 7, 8]) {
      const css = sheet(n)
      const at = css.indexOf(settledSelector(n, "::after") + " {")
      expect(at, `gate ${n}`).toBeGreaterThan(-1)
      const body = css.slice(at, css.indexOf("}", at))
      expect(body, `gate ${n}`).toContain(n === 6 ? "opacity: 1;" : "transform: none;")
    }
  })
  it("fills the number of gate 3 and the marker of gate 2 settled in an unarmed list too", () => {
    const g3 = sheet(3)
    const at3 = g3.indexOf(settledSelector(3, "::before") + " {")
    expect(at3).toBeGreaterThan(-1)
    expect(g3.slice(at3, g3.indexOf("}", at3))).toContain("background: var(--ab-gp-ac);")
    const g2 = sheet(2)
    const at2 = g2.indexOf(settledSelector(2, " > .ab-gate-b") + " {")
    expect(at2).toBeGreaterThan(-1)
    expect(g2.slice(at2, g2.indexOf("}", at2))).toContain("background-size: 100% 100%;")
  })
  it("uses the margin only above the breakpoint: the shared sheet puts a note under the text at 1180 px and below, and the sheets of the gates put it beside the step from 1181 px", () => {
    expect(paper).toMatch(/@media \(max-width: 1180px\) \{\n  \.ab-learn-gpage\[data-look="paper"\] \.ab-gate-ol > li > \.ab-gate-note \{\n    position: static;/)
    for (const n of [2, 4, 5, 6, 7, 8]) {
      const block = f3e(n)
      const wide = block.indexOf("@media (min-width: 1181px)")
      expect(wide, `gate ${n}`).toBeGreaterThan(-1)
      expect(block.slice(0, wide), `gate ${n}`).not.toMatch(/margin-left:/)
      expect(block.slice(wide), `gate ${n}`).toMatch(/margin-left: \d+px;/)
    }
  })
  it("switches every one of these animations and transitions off under less motion", () => {
    const at = paper.indexOf('@media (prefers-reduced-motion: reduce) {\n  .ab-learn-gpage[data-look="paper"] .ab-gate-ol > li::before')
    expect(at).toBeGreaterThan(-1)
    const block = paper.slice(at, paper.indexOf("\n}\n", at))
    for (const part of ["li::before", "li::after", "li .ab-gate-note"]) expect(block).toContain(`.ab-gate-ol > ${part}`)
    expect(block).toContain("animation: none !important;")
    expect(block).toContain("transition: none !important;")
  })
  it("has keyframes for every animation that the sheets of the gates start, and starts the ones of Packet F3e from the class in only", () => {
    const sheets = readdirSync("src").filter((name) => /^gate(Paper|Theme\d+)\.css$/.test(name))
    const css = sheets.map((name) => read("src/" + name)).join("\n")
    const defined = new Set([...css.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]))
    const named = [...css.matchAll(/animation: ([\w-]+)/g)].map((m) => m[1] as string).filter((name) => name !== "none")
    for (const name of named) expect(defined.has(name), name).toBe(true)
    for (let n = 3; n <= 8; n++) {
      for (const m of f3e(n).matchAll(/([^{}]+)\{[^{}]*animation: (ab-gp-(?:dp4|th4|fl5|pt5|rl6|ts6|dr7|sl7|gl8|ntx))/g)) {
        expect(m[1], `${m[2]} in gate ${n}`).toMatch(/li\.in/)
      }
    }
  })
  it("has the sheet that wakes a step exactly for the gates in STEP_ANIMATION_GATES (a gate that wakes with no sheet, or a sheet that never wakes, is a mistake)", () => {
    const withSheet = [] as string[]
    for (let n = 1; n <= 11; n++) if (/ > li\.in/.test(sheet(n))) withSheet.push(`PYG-${n}`)
    expect(withSheet).toEqual([...STEP_ANIMATION_GATES])
  })
})
