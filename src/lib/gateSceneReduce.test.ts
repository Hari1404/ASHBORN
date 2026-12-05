// Less motion reaches the whole of every gate scene (Packet F3, DECISIONS_LEARN.md 19z). Found 5 Dec 2026 with `document.getAnimations()` in a browser (compare/scripts/reduced.py): the reduce rule of each src/gateSceneN.css was `.ab-gsN, .ab-gsN *`, and `*` does not match ::before or ::after, so the blinking sign of gate 4 (`steps(2) infinite` on `.ab-gs4-sgn::before` and `::after`) still ran for a person who had asked for less motion.
// This test reads the eleven files and holds the rule: some `prefers-reduced-motion: reduce` block of each file lists the root, everything in it, and the pseudo-elements of both, and switches animation AND transition off with !important (the scenes set their own animations with class selectors that a plain rule would not beat).
// The picture itself (no running animation, no changed pixel) is measured in a browser; jsdom has no animations.
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const GATES = Array.from({ length: 11 }, (_, i) => i + 1)
const read = (file: string): string => readFileSync(file, "utf8").replace(/\r\n/g, "\n")

// The text of every block that opens with `@media (prefers-reduced-motion: reduce)` (gate 2 writes it once without the space after the colon), up to its closing brace at the start of a line.
function reduceBlocks(css: string): string[] {
  const blocks: string[] = []
  const opener = /@media \(prefers-reduced-motion:\s*reduce\) \{/g
  for (let m = opener.exec(css); m !== null; m = opener.exec(css)) {
    const end = css.indexOf("\n}", m.index)
    blocks.push(css.slice(m.index, end < 0 ? css.length : end))
  }
  return blocks
}
const selectorsOf = (n: number): string[] => [`.ab-gs${n}`, `.ab-gs${n} *`, `.ab-gs${n}::before`, `.ab-gs${n}::after`, `.ab-gs${n} *::before`, `.ab-gs${n} *::after`]
// The selector list of a block: what stands before its first `{` after the media line, split at the commas.
function listed(block: string): string[] {
  const inner = block.slice(block.indexOf("{") + 1)
  return inner
    .slice(0, inner.indexOf("{"))
    .split(",")
    .map((s) => s.trim())
}

describe("less motion reaches the pseudo-elements of every gate scene", () => {
  it.each(GATES)("gate %i: a reduce rule lists the root, everything in it, and the ::before and ::after of both", (n) => {
    const blocks = reduceBlocks(read(`src/gateScene${n}.css`))
    expect(blocks.length).toBeGreaterThan(0)
    const full = blocks.find((b) => selectorsOf(n).every((s) => listed(b).includes(s)))
    expect(full, `no reduce rule of src/gateScene${n}.css lists ${selectorsOf(n).join(" | ")}`).toBeDefined()
  })

  it.each(GATES)("gate %i: that rule switches the animation and the transition off with !important", (n) => {
    const full = reduceBlocks(read(`src/gateScene${n}.css`)).find((b) => selectorsOf(n).every((s) => listed(b).includes(s)))
    expect(full).toBeDefined()
    expect(full).toContain("animation: none !important;")
    expect(full).toContain("transition: none !important;")
  })

  it("has the helper itself right: it tells a rule with `*` only from one with the pseudo-elements, and sees the block with no space after the colon", () => {
    const old = ".ab-gs4,\n  .ab-gs4 * {\n    animation: none !important;\n  }"
    const sheet = `@media (prefers-reduced-motion:reduce) {\n  ${old}\n}`
    const blocks = reduceBlocks(sheet)
    expect(blocks).toHaveLength(1)
    expect(selectorsOf(4).every((s) => listed(blocks[0] ?? "").includes(s))).toBe(false)
    expect(listed(blocks[0] ?? "")).toEqual([".ab-gs4", ".ab-gs4 *"])
  })
})
