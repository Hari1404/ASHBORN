// The numbers of src/learnGateFrame.css that no other test holds and that cannot be seen in jsdom (Packet F2, DECISIONS_LEARN.md 19y, CONNECTIONS.md C92 and C95): the picture itself is only measured in a browser, so this test reads the file and holds the numbers that the picture rests on.
// Held: the progress line and its marker stop at the SAME distance short of the right edge, and that distance clears the Menu button (its width, the padding of its header, the marker and the halo it throws on paper); the band is under the bar and the Menu button; a page that has the frame draws every section (content-visibility: visible beats the auto of the reading column); less motion switches the thump and the sliding dots off.
// Found by a mutation check (4 Dec 2026): the gap was changed from 130 px to 110 px and every test still passed.
import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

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

  it("is drawn from counter(n) by the themes of gates 3 to 8 and from the browser's list-item by the shared sheet", () => {
    expect(used.get("n")).toEqual(["gateTheme3.css", "gateTheme4.css", "gateTheme5.css", "gateTheme6.css", "gateTheme7.css", "gateTheme8.css"])
    expect(used.get("list-item")).toEqual(["gatePaper.css"])
  })
})

describe("the text of gate 6 keeps its brackets", () => {
  it("switches ligatures off, because Manrope turns the (c) of a list into the copyright sign", () => {
    const theme = read("src/gateTheme6.css")
    expect(rule(theme, '.ab-learn-gpage[data-card="PYG-6"] .ab-gate')).toContain("font-variant-ligatures: none;")
  })
})
