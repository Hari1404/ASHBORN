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
