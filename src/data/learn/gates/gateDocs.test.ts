// The 11 hard Python gates as data (Packet F1, DECISIONS_LEARN.md 19w). What these tests hold: every file has the shape of GateDoc, the tag and the region are the real ones, Step 1 is today's task word for word (tier1.ts is FINAL, L-57), the notes for the owner never reached a file,
// every item named is a real item, each file is small enough to be its own chunk, and the generator that writes the files is deterministic and agrees with the committed files.
// The generator is a Python script. The two tests that run it skip themselves when no Python can be found, so a machine without Python still runs everything else; the committed JSON files are what the app reads.
import { spawnSync } from "node:child_process"
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { gzipSync } from "node:zlib"
import { describe, expect, it } from "vitest"
import { LEARN_INDEX } from "@/lib/learnRules"
import { gateTagMap } from "@/lib/learnView"
import type { Block, GateDoc, Inline, ListItem } from "./gateDoc"

const files = import.meta.glob<GateDoc>("./PYG-*.json", { eager: true, import: "default" })
const DOCS: GateDoc[] = Object.values(files).sort((a, b) => Number(a.tag.replace(/\D/g, "")) - Number(b.tag.replace(/\D/g, "")))
const TAGS = Array.from({ length: 11 }, (_, i) => `PYG-${i + 1}`)
const GZIP_BUDGET = 12 * 1024 // PROPOSAL of the handoff (6.3), not agreed: one gate document <= 12 kB gzip

// ---- the shape ----
function inlineProblems(x: unknown, where: string): string[] {
  if (!Array.isArray(x)) return [`${where}: not a list`]
  const out: string[] = []
  x.forEach((part: unknown, i) => {
    const at = `${where}[${i}]`
    if (typeof part === "string") return
    if (typeof part !== "object" || part === null) return void out.push(`${at}: not text and not an object`)
    const keys = Object.keys(part)
    if (keys.length !== 1) return void out.push(`${at}: an object with ${keys.length} keys`)
    const [k] = keys
    const v = (part as Record<string, unknown>)[k as string]
    if (k === "c") {
      if (typeof v !== "string") out.push(`${at}.c: not text`)
    } else if (k === "b" || k === "i") out.push(...inlineProblems(v, `${at}.${k}`))
    else out.push(`${at}: unknown key ${k}`)
  })
  return out
}

function itemProblems(li: unknown, where: string): string[] {
  if (!Array.isArray(li) || li.length === 0) return [`${where}: no items`]
  return (li as ListItem[]).flatMap((item, i) => [...inlineProblems(item.x, `${where}[${i}].x`), ...(item.more === undefined ? [] : blockProblems(item.more, `${where}[${i}].more`))])
}

function blockProblems(blocks: unknown, where: string): string[] {
  if (!Array.isArray(blocks)) return [`${where}: not a list`]
  const out: string[] = []
  ;(blocks as Block[]).forEach((b, i) => {
    const at = `${where}[${i}]`
    switch (b.t) {
      case "p":
      case "lead":
        out.push(...inlineProblems(b.x, `${at}.x`))
        break
      case "h":
        if (b.lvl !== 3 && b.lvl !== 4) out.push(`${at}.lvl`)
        out.push(...inlineProblems(b.x, `${at}.x`))
        break
      case "ul":
        out.push(...itemProblems(b.li, `${at}.li`))
        break
      case "ol":
        out.push(...itemProblems(b.li, `${at}.li`))
        if (b.start !== undefined && !Number.isInteger(b.start)) out.push(`${at}.start`)
        break
      case "table":
        if (!Array.isArray(b.head) || b.head.length === 0) out.push(`${at}.head`)
        else b.head.forEach((cell, c) => out.push(...inlineProblems(cell, `${at}.head[${c}]`)))
        if (!Array.isArray(b.rows) || b.rows.length === 0) out.push(`${at}.rows`)
        else
          b.rows.forEach((row, r) => {
            if (row.length !== b.head.length) out.push(`${at}.rows[${r}]: ${row.length} cells for ${b.head.length} columns`)
            row.forEach((cell, c) => out.push(...inlineProblems(cell, `${at}.rows[${r}][${c}]`)))
          })
        break
      case "code":
        if (!["python", "text", "sh"].includes(b.lang)) out.push(`${at}.lang ${String(b.lang)}`)
        if (typeof b.x !== "string" || b.x === "") out.push(`${at}.x`)
        break
      default:
        out.push(`${at}: unknown block ${String((b as { t: unknown }).t)}`)
    }
  })
  return out
}

export function gateDocProblems(doc: GateDoc): string[] {
  const out: string[] = []
  if (typeof doc.tag !== "string" || !/^PYG-\d+$/.test(doc.tag)) out.push("tag")
  if (typeof doc.region !== "string") out.push("region")
  if (typeof doc.title !== "string" || doc.title.trim() === "") out.push("title")
  if (!Number.isInteger(doc.seedMinutes) || doc.seedMinutes <= 0) out.push("seedMinutes")
  if (!Array.isArray(doc.uses) || doc.uses.length === 0 || doc.uses.some((u) => typeof u !== "string")) out.push("uses")
  if (!Array.isArray(doc.pulls)) out.push("pulls")
  else
    doc.pulls.forEach((p, i) => {
      if (typeof p.from !== "string" || !Array.isArray(p.items) || p.items.length === 0) out.push(`pulls[${i}]`)
      out.push(...inlineProblems(p.usedFor, `pulls[${i}].usedFor`))
    })
  out.push(...blockProblems(doc.step1, "step1"))
  if (typeof doc.step2?.title !== "string" || doc.step2.title.trim() === "") out.push("step2.title")
  out.push(...blockProblems(doc.step2?.blocks, "step2.blocks"))
  out.push(...blockProblems(doc.answer, "answer"))
  if (doc.step1?.length === 0 || doc.step2?.blocks?.length === 0 || doc.answer?.length === 0) out.push("a part is empty")
  return out
}

// ---- text of a document, for the comparisons ----
function inl(x: readonly Inline[]): string {
  return x.map((p) => (typeof p === "string" ? p : "c" in p ? p.c : "b" in p ? inl(p.b) : inl(p.i))).join("")
}
function allText(doc: GateDoc): string {
  const parts: string[] = [doc.title, doc.step2.title]
  const walk = (bs: readonly Block[]): void => {
    for (const b of bs) {
      if (b.t === "code") parts.push(b.x)
      else if (b.t === "p" || b.t === "lead" || b.t === "h") parts.push(inl(b.x))
      else if (b.t === "ul" || b.t === "ol")
        for (const li of b.li) {
          parts.push(inl(li.x))
          if (li.more !== undefined) walk(li.more)
        }
      else {
        b.head.forEach((c) => parts.push(inl(c)))
        b.rows.forEach((r) => r.forEach((c) => parts.push(inl(c))))
      }
    }
  }
  walk(doc.step1)
  walk(doc.step2.blocks)
  walk(doc.answer)
  doc.pulls.forEach((p) => parts.push(p.from, p.items.join(" "), inl(p.usedFor)))
  return parts.join("\n")
}
const norm = (s: string): string => s.replace(/\s+/g, " ").trim()

describe("the 11 hard gate documents", () => {
  it("are 11 files, PYG-1 to PYG-11, each with the tag of its own file name", () => {
    expect(DOCS.map((d) => d.tag)).toEqual(TAGS)
    for (const [path, doc] of Object.entries(files)) expect(path).toBe(`./${doc.tag}.json`)
  })

  it("have the shape of GateDoc, all the way down (every piece of text, list, table and code block)", () => {
    for (const doc of DOCS) expect(gateDocProblems(doc), doc.tag).toEqual([])
  })

  it("belong to the python region whose gate carries the tag, and say which items they use: all the items of that region", () => {
    const tags = gateTagMap(LEARN_INDEX)
    for (const doc of DOCS) {
      expect(tags.byTag.get(doc.tag), doc.tag).toBe(doc.region)
      const at = LEARN_INDEX.regions.get(doc.region)
      expect(at?.subject, doc.tag).toBe("python")
      expect(doc.uses, doc.tag).toEqual(at?.itemIds)
    }
  })

  it("carry the name of the task of their region as their title, so the tile of the region and the page of the gate say the same name (the owner chose the gate names of his file, and the 11 Python tiles of tier1.ts follow them; the names of the scenes and of Step 2 are not the task name and stay)", () => {
    const tags = gateTagMap(LEARN_INDEX)
    for (const doc of DOCS) {
      const task = LEARN_INDEX.regions.get(tags.byTag.get(doc.tag) ?? "")?.region.task.t
      expect(task, doc.tag).toBeTruthy()
      expect(doc.title, doc.tag).toBe(task)
    }
  })

  it("name only real items in Uses and in Pulls in", () => {
    for (const doc of DOCS) {
      for (const id of doc.uses) expect(LEARN_INDEX.items.has(id), `${doc.tag} uses ${id}`).toBe(true)
      for (const pull of doc.pulls) for (const id of pull.items) expect(LEARN_INDEX.items.has(id), `${doc.tag} pulls ${id}`).toBe(true)
    }
  })

  it("pull an item of their own region in exactly one place: the Python K row of PYG-11 (the source of that gate lists its own three items as a row; nobody has decided to take it out)", () => {
    const own: Record<string, string[]> = {}
    for (const doc of DOCS) {
      const mine = new Set(LEARN_INDEX.regions.get(doc.region)?.itemIds)
      const hit = doc.pulls.flatMap((p) => p.items.filter((id) => mine.has(id)))
      if (hit.length > 0) own[doc.tag] = hit
    }
    expect(own).toEqual({ "PYG-11": ["PY-42", "PY-43", "PY-44"] })
  })

  it("carry Step 1 as today's task, word for word (tier1.ts is FINAL): the same text and the same code, character for character", () => {
    const tags = gateTagMap(LEARN_INDEX)
    for (const doc of DOCS) {
      const task = LEARN_INDEX.regions.get(tags.byTag.get(doc.tag) ?? "")?.region.task.k ?? ""
      const pieces = task.split(/```[a-z]*\n?/)
      const repoCode = pieces.filter((_, i) => i % 2 === 1).map((c) => c.replace(/\n+$/, ""))
      const repoProse = norm(pieces.filter((_, i) => i % 2 === 0).join(" "))
      const jsonCode = doc.step1.flatMap((b) => (b.t === "code" ? [b.x] : []))
      const jsonProse = norm(doc.step1.flatMap((b) => (b.t === "p" || b.t === "lead" ? [inl(b.x)] : [])).join(" "))
      expect(jsonCode, doc.tag).toEqual(repoCode)
      // The gate source puts the label "Task: " in front of the repo's words; the repo's words themselves are unchanged.
      expect(jsonProse, doc.tag).toBe("Task: " + repoProse.replace(/`/g, ""))
    }
  })

  it("never carry the notes for the owner: no 'Notes for Hari', no 'Not taught', no 'Not checked' in any file", () => {
    for (const doc of DOCS) {
      const text = allText(doc)
      expect(text, doc.tag).not.toMatch(/Notes for Hari/)
      expect(text, doc.tag).not.toMatch(/Not taught/)
      expect(text, doc.tag).not.toMatch(/Not checked/)
    }
    for (const name of readdirSync(resolve(__dirname)).filter((n) => n.endsWith(".json"))) {
      const raw = readFileSync(resolve(__dirname, name), "utf8")
      expect(raw, name).not.toMatch(/Notes for Hari|Not taught|Not checked/)
    }
  })

  it("keep each file small enough to be its own chunk: at most 12 kB gzip (the handoff's proposal, 6.3)", () => {
    for (const name of readdirSync(resolve(__dirname)).filter((n) => n.endsWith(".json"))) {
      const bytes = gzipSync(readFileSync(resolve(__dirname, name))).length
      expect(bytes, name).toBeLessThanOrEqual(GZIP_BUDGET)
    }
  })

  it("keep the time seed of each gate in the range the page promised (60 to 120 minutes)", () => {
    expect(DOCS.map((d) => d.seedMinutes)).toEqual([60, 75, 75, 90, 105, 105, 105, 105, 120, 90, 120])
  })

  it("end with the hidden part: the check numbers first, then what a good answer shows, then the hints", () => {
    for (const doc of DOCS) {
      const labels = doc.answer.flatMap((b) => (b.t === "h" || b.t === "lead" ? [inl(b.x)] : []))
      expect(labels.some((l) => /Check numbers/.test(l)), doc.tag).toBe(true)
      expect(labels.some((l) => /What a good answer shows/.test(l)), doc.tag).toBe(true)
      expect(labels.some((l) => /If you are stuck/.test(l)), doc.tag).toBe(true)
    }
  })
})

// ---- the generator (Python) ----
function findPython(): string | null {
  for (const cmd of ["python3", "python", "py"]) {
    const run = spawnSync(cmd, ["--version"], { encoding: "utf8" })
    if (run.status === 0) return cmd
  }
  return null
}
const PYTHON = findPython()
const GENERATOR = resolve(process.cwd(), "tools", "gate_md_to_json.py")
const SOURCES = resolve(process.cwd(), "tools", "gate_src")

function generate(out: string, more: string[] = []): { status: number | null; text: string } {
  const run = spawnSync(PYTHON as string, [GENERATOR, "--src", SOURCES, "--out", out, ...more], { encoding: "utf8" })
  return { status: run.status, text: run.stdout + run.stderr }
}

describe.skipIf(PYTHON === null)("the generator tools/gate_md_to_json.py", () => {
  it("is deterministic: two runs write the same bytes, and the bytes are the committed files", () => {
    const a = mkdtempSync(join(tmpdir(), "gates-a-"))
    const b = mkdtempSync(join(tmpdir(), "gates-b-"))
    try {
      expect(generate(a).status).toBe(0)
      expect(generate(b).status).toBe(0)
      const names = readdirSync(a).filter((n) => n.endsWith(".json")).sort()
      expect(names).toEqual(TAGS.map((t) => `${t}.json`).sort())
      for (const name of names) {
        const one = readFileSync(join(a, name))
        expect(one.equals(readFileSync(join(b, name))), name).toBe(true)
        // the committed side is read with CRLF turned into LF: a Windows checkout (git autocrlf) gives the same file with other line ends
        expect(one.toString("utf8") === readFileSync(resolve(__dirname, name), "utf8").replace(/\r\n/g, "\n"), `${name} differs from the committed file: run python tools/gate_md_to_json.py`).toBe(true)
      }
    } finally {
      rmSync(a, { recursive: true, force: true })
      rmSync(b, { recursive: true, force: true })
    }
  }, 60_000)

  it("says so with --check when a committed file differs from its source, and says nothing is wrong when none does", () => {
    const dir = mkdtempSync(join(tmpdir(), "gates-c-"))
    try {
      cpSync(resolve(__dirname), dir, { recursive: true, filter: (p) => !p.endsWith(".ts") })
      expect(generate(dir, ["--check"]).status).toBe(0)
      const file = join(dir, "PYG-3.json")
      writeFileSync(file, readFileSync(file, "utf8").replace("Shuttle fare desk", "Shuttle fare desk (edited by hand)"))
      expect(generate(dir, ["--check"]).status).toBe(1)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 60_000)

  it("finds the committed files in order when they have CRLF line ends (a fresh checkout on Windows), and still finds a hand edit", () => {
    const dir = mkdtempSync(join(tmpdir(), "gates-crlf-"))
    try {
      cpSync(resolve(__dirname), dir, { recursive: true, filter: (p) => !p.endsWith(".ts") })
      for (const t of TAGS) {
        const file = join(dir, `${t}.json`)
        writeFileSync(file, readFileSync(file, "utf8").replace(/\r\n/g, "\n").replace(/\n/g, "\r\n"))
      }
      expect(readFileSync(join(dir, "PYG-3.json"), "utf8")).toContain("\r\n")
      expect(generate(dir, ["--check"]).status).toBe(0)
      const file = join(dir, "PYG-3.json")
      writeFileSync(file, readFileSync(file, "utf8").replace("Shuttle fare desk", "Shuttle fare desk (edited by hand)"))
      expect(generate(dir, ["--check"]).status).toBe(1)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 60_000)

  it("stops, and names the file, when a source has a line it cannot read", () => {
    const src = mkdtempSync(join(tmpdir(), "gates-src-"))
    const out = mkdtempSync(join(tmpdir(), "gates-out-"))
    try {
      cpSync(SOURCES, src, { recursive: true })
      const bad = join(src, "python_A", "gate.md")
      writeFileSync(bad, readFileSync(bad, "utf8").replace("Uses: PY-1", "Uses PY-1"))
      const run = spawnSync(PYTHON as string, [GENERATOR, "--src", src, "--out", out], { encoding: "utf8" })
      expect(run.status).not.toBe(0)
      expect(run.stdout + run.stderr).toMatch(/python_A/)
      expect(readdirSync(out).filter((n) => n.endsWith(".json"))).toEqual([]) // a source it cannot read writes nothing
    } finally {
      rmSync(src, { recursive: true, force: true })
      rmSync(out, { recursive: true, force: true })
    }
  }, 60_000)
})
