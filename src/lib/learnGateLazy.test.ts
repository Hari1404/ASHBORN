// THE LAZY RULES of Packet F1 (handoff 6.2, rules A to D and F), kept by reading the code that decides them: what imports what. A test that read the built files would need a build first; these need none, and they fail the moment someone makes a gate document, the reading page or its css a part of the first load.
// The built sizes are measured by hand and written in the checkpoint notes (a number that is measured is not a number that is guessed).
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, relative, resolve, sep } from "node:path"
import { describe, expect, it } from "vitest"

const SRC = resolve(process.cwd(), "src")
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}
const rel = (f: string): string => relative(process.cwd(), f).split(sep).join("/")
const read = (f: string): string => readFileSync(f, "utf8").replace(/\r\n/g, "\n")
const isTest = (f: string): boolean => /\.test\.(ts|tsx)$/.test(f)
const SOURCES = walk(SRC).filter((f) => /\.(ts|tsx)$/.test(f) && !isTest(f))
const code = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")

describe("the hard gates are loaded when a gate is opened, and not before (rules A and B)", () => {
  it("fetches the documents with a lazy glob (no `eager`), in ONE place", () => {
    const users = SOURCES.filter((f) => /import\.meta\.glob/.test(code(read(f))))
    expect(users.map(rel)).toEqual(["src/lib/learnGateDoc.ts"])
    const text = code(read(users[0] as string))
    expect(text).toMatch(/import\.meta\.glob<GateDoc>\("\.\.\/data\/learn\/gates\/PYG-\*\.json"/)
    expect(text).not.toMatch(/eager/)
  })

  it("imports no gate document as a module: no static import of a json file from the gates folder, anywhere", () => {
    for (const f of SOURCES) expect(code(read(f)), rel(f)).not.toMatch(/^\s*import[^;\n]*gates\/[^"']*\.json["']/m)
  })

  it("imports the reading page only with import() (lazy), never with a static import", () => {
    const hits: string[] = []
    for (const f of SOURCES) {
      const text = code(read(f))
      if (/^\s*import[^;\n]*LearnGateReading["']/m.test(text)) hits.push(`static import in ${rel(f)}`)
      if (/import\(\s*["'][^"']*LearnGateReading["']\s*\)/.test(text)) hits.push(`import() in ${rel(f)}`)
    }
    expect(hits).toEqual(["import() in src/components/LearnItemCard.tsx"]) // the lazy() of the page and the early import() that starts the same chunk
  })

  it("keeps the gate css out of everything but the reading page: only LearnGateReading.tsx imports learnGate.css", () => {
    const users = SOURCES.filter((f) => /learnGate\.css/.test(code(read(f))))
    expect(users.map(rel)).toEqual(["src/components/LearnGateReading.tsx"])
    expect(read(resolve(SRC, "components/LearnGateReading.tsx"))).toMatch(/^import "@\/learnGate\.css"$/m)
  })

  it("asks for the document of the gate ahead only from the item card, and only for the last item of a region", () => {
    const callers = SOURCES.filter((f) => /prefetchGateDoc\(/.test(code(read(f)))).map(rel)
    expect(callers).toEqual(["src/components/LearnItemCard.tsx", "src/lib/learnGateDoc.ts"])
    expect(code(read(resolve(SRC, "components/LearnItemCard.tsx")))).toMatch(/const gateAhead = card\.nextIsGate \? card\.next : null/)
  })
})

describe("the reading page does no work per element (rules C and D)", () => {
  const reading = code(read(resolve(SRC, "components/LearnGateReading.tsx")))

  it("has no resize or mutation observer, no listener, no timer and no frame loop", () => {
    for (const word of ["ResizeObserver", "MutationObserver", "addEventListener", "setTimeout", "setInterval", "requestAnimationFrame"]) expect(reading, word).not.toContain(word)
  })

  // The ONE exception (Packet F3e, DECISIONS_LEARN.md 19z, still to be confirmed by the owner): the numbered lists of Step 2 of the gates that have a sheet that wakes them watch their steps, so that a number, a line and a note start when they are seen. It must stay ONE IntersectionObserver, in ONE function (GateOl), that does nothing unless the list is told to animate; nothing else in the file may watch anything.
  it("has ONE IntersectionObserver, inside GateOl, and GateOl does nothing unless it is told to animate", () => {
    const start = reading.indexOf("function GateOl(")
    expect(start).toBeGreaterThan(-1)
    const end = reading.indexOf("\nfunction ", start + 1)
    const gateOl = reading.slice(start, end)
    expect((reading.match(/new IntersectionObserver\(/g) ?? []).length).toBe(1)
    expect(gateOl).toContain("new IntersectionObserver(")
    expect(reading.replace(gateOl, "")).not.toContain("IntersectionObserver")
    expect(gateOl).toMatch(/if \(!animate \|\| ol === null \|\| typeof IntersectionObserver === "undefined"\) return/)
  })

  it("tells a list to animate only in Step 2, and only for a gate that STEP_ANIMATION_GATES names", () => {
    expect(reading).toMatch(/<GateOl [^>]*animate=\{wake === true\}/)
    expect(reading).toMatch(/<Blocks blocks=\{doc\.step2\.blocks\} notes=\{notes\} wake=\{STEP_ANIMATION_GATES\.has\(doc\.tag\)\} \/>/)
    expect((reading.match(/wake=\{/g) ?? []).length).toBe(1) // no other place passes wake: Step 1, the answer and the lists inside list items are never watched
  })

  it("draws no raw html and parses no markdown at run time", () => {
    expect(reading).not.toMatch(/dangerouslySetInnerHTML|innerHTML|insertAdjacentHTML/)
    expect(reading).not.toMatch(/from "(marked|markdown-it|remark|react-markdown|highlight\.js|prismjs|shiki)/)
  })

  it("mounts the answer only after it was opened once (the answer is about half of a gate)", () => {
    expect(reading).toMatch(/\{everOpened \? \(/)
    expect(reading).toMatch(/if \(revealed && !everOpened\) setEverOpened\(true\)/)
  })

  it("writes nothing on the root of the page", () => {
    expect(reading).not.toMatch(/documentElement|document\.body|document\.head/)
  })
})

describe("the css of the reading column is scoped to the gate (rule F)", () => {
  const css = read(resolve(SRC, "learnGate.css")).replace(/\/\*[\s\S]*?\*\//g, "")

  it("starts every rule with .ab-gate, and has no :root, no html and no body rule", () => {
    const selectors = [...css.matchAll(/(^|[{}])\s*([^{}@]+)\{/g)].map((m) => (m[2] as string).trim()).filter((s) => s !== "")
    expect(selectors.length).toBeGreaterThan(20)
    for (const list of selectors) for (const one of list.split(",")) expect(one.trim(), one).toMatch(/^\.ab-gate/)
    expect(css).not.toMatch(/:root|(^|\s)(html|body)\s*[{,]/)
  })

  it("lets the browser skip what is below the first screen (content-visibility with an intrinsic size)", () => {
    expect(css).toMatch(/content-visibility:\s*auto/)
    expect(css).toMatch(/contain-intrinsic-size:\s*auto 760px/)
  })

  it("keeps the column about 72 characters wide (760 px) and lets tables and code scroll inside their own box", () => {
    expect(css).toMatch(/\.ab-gate \{[^}]*max-width:\s*760px/)
    expect(css).toMatch(/\.ab-gate-tw \{[^}]*overflow-x:\s*auto/)
    expect(css).toMatch(/\.ab-gate-pre \{[^}]*overflow-x:\s*auto/)
  })

  it("keeps a list as wide as the column: its one grid column is minmax(0, 1fr), so a code block in a list item cannot widen it past the window", () => {
    expect(css).toMatch(/\.ab-gate-ul,\s*\.ab-gate-ol \{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/)
  })
})

// Packet F3f (DECISIONS_LEARN.md 19ab, CONNECTIONS.md C97): the curtain over the Learn screen. Kept by reading the code, like the rules above.
describe("the curtain keeps to its place (Packet F3f)", () => {
  const curtain = code(read(resolve(SRC, "lib/gateCurtain.ts")))

  it("starts the whole gate page ahead (gateReady) only inside LearnItemCard.tsx, and the screen asks for it only as LearnGatePage.ready", () => {
    expect(SOURCES.filter((f) => /\bgateReady\(/.test(code(read(f)))).map(rel)).toEqual(["src/components/LearnItemCard.tsx"]) // defined and called with parentheses nowhere else (a word in a comment is not a use)
    expect(code(read(resolve(SRC, "components/LearnItemCard.tsx")))).not.toMatch(/export[^\n]*\bgateReady\b/) // and not exported: the screen gets it as a member of LearnGatePage
    expect(SOURCES.filter((f) => /LearnGatePage\.ready\(/.test(code(read(f)))).map(rel)).toEqual(["src/components/LearnScreen.tsx"])
    expect(code(read(resolve(SRC, "components/LearnItemCard.tsx")))).toMatch(/^LearnGatePage\.ready = gateReady$/m)
  })

  it("writes nothing on the page root: gateCurtain.ts has no documentElement and no document.head, and puts ONE element on document.body", () => {
    expect(curtain).not.toMatch(/documentElement|\.head\b/)
    expect((curtain.match(/\.body\b/g) ?? []).length).toBe(1)
    expect(curtain).toMatch(/doc\.body\.appendChild\(el\)/)
    expect(curtain).toMatch(/root\.setAttribute\(CURTAIN_HELD, "held"\)/) // the held mark goes on the root of the SCREEN
  })

  it("keeps the css of the curtain inside its own block: no :root, no html, no body rule, every rule starts with the screen or the curtain element", () => {
    const whole = read(resolve(SRC, "learn.css"))
    // The marker is put together here, not written out: scripts/check-tags.mjs counts every written tag line, in test files too.
    const mark = (end: "START" | "END"): string => `/* ${["AB", "LEARN.GATE-CURTAIN"].join(":")}:${end} */`
    const from = whole.indexOf(mark("START"))
    const to = whole.indexOf(mark("END"))
    expect(from).toBeGreaterThan(-1)
    expect(to).toBeGreaterThan(from)
    expect(whole.indexOf(mark("START"), from + 1)).toBe(-1) // one block only
    const block = whole.slice(from, to).replace(/\/\*[\s\S]*?\*\//g, "")
    expect(block).not.toMatch(/:root|(^|[\s,{}])(html|body)\s*[{,]/)
    // Rules of the block, without the steps inside @keyframes (from, to, 50%) and without the @media heads.
    const flat = block.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "")
    const selectors = [...flat.matchAll(/(^|[{}])\s*([^{}@]+)\{/g)].map((m) => (m[2] as string).trim()).filter((x) => x !== "")
    expect(selectors.length).toBeGreaterThan(15)
    for (const list of selectors) for (const one of list.split(",")) expect(one.trim(), one).toMatch(/^(\.ab-learn|\[data-ab-curtain)/)
  })
})
