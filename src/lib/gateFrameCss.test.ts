// The numbers of src/learnGateFrame.css that no other test holds and that cannot be seen in jsdom (Packet F2, DECISIONS_LEARN.md 19y, CONNECTIONS.md C92 and C95): the picture itself is only measured in a browser, so this test reads the file and holds the numbers that the picture rests on.
// Held: the progress line and its marker stop at the SAME distance short of the right edge, and that distance clears the Menu button (its width, the padding of its header, the marker and the halo it throws on paper); the band is under the bar and the Menu button; a page that has the frame draws every section (content-visibility: visible beats the auto of the reading column); less motion switches the thump and the sliding dots off.
// Found by a mutation check (4 Dec 2026): the gap was changed from 130 px to 110 px and every test still passed.
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const read = (file: string): string => readFileSync(file, "utf8").replace(/\r\n/g, "\n")
const frame = read("src/learnGateFrame.css")
const menu = read("src/menu.css")
const learn = read("src/learn.css")
const gate = read("src/learnGate.css")
const theme = read("src/gateTheme10.css")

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
    const halo = /box-shadow: 0 0 0 (\d+)px #f4f3f0;/.exec(theme.slice(theme.indexOf('sm-toggle[aria-expanded="false"] {')))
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
