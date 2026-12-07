import { describe, expect, it } from "vitest"
import { learnLabelProblems } from "@/lib/learnLabel"
import { LEARN_INDEX, NO_FACTS, type LearnFacts } from "@/lib/learnRules"
import { OPEN_TIER } from "@/lib/learnView"
import { COURSERA_BLUE, labelOf, learnChoices, reviewGroups, reviewPlace, reviewView, sideColour, sideWord, sidesOf } from "@/lib/timerLearn"

// AB:TIMER.TESTS:START
const all = Array.from(LEARN_INDEX.items.values())
const withVia = all.find((x) => x.item.via !== undefined)
const without = all.find((x) => x.item.via === undefined)
if (withVia === undefined || without === undefined) throw new Error("the content needs one item with and one without a Coursera lesson")

function facts(started: string[], done: string[] = []): LearnFacts {
  const items: Record<string, { startedDay: string; doneDay: string | null }> = {}
  for (const id of started) items[id] = { startedDay: "2026-10-01", doneDay: null }
  for (const id of done) items[id] = { startedDay: "2026-10-01", doneDay: "2026-10-02" }
  return { items, regions: {} }
}

describe("learnChoices", () => {
  it("has no choice when nothing is started", () => {
    expect(learnChoices(NO_FACTS)).toEqual([])
  })

  it("lists a started item as first and a done item as review, the started ones first", () => {
    const [a, b] = [withVia.item.id, without.item.id]
    const list = learnChoices(facts([b], [a]))
    expect(list.map((c) => [c.id, c.kind])).toEqual([
      [b, "first"],
      [a, "review"],
    ])
    expect(list[0]?.what).toBe("item:" + b)
    expect(list[0]?.key).toBe(b + ":first")
    expect(list[0]?.title).toBe(without.item.t)
  })

  it("takes the source of the item from its Coursera lesson, and own when it has none", () => {
    const list = learnChoices(facts([withVia.item.id, without.item.id]))
    expect(list.find((c) => c.id === withVia.item.id)?.preset).toBe(withVia.item.via?.path)
    expect(list.find((c) => c.id === without.item.id)?.preset).toBe("own")
  })

  it("every label it makes has the shapes the database accepts", () => {
    for (const c of learnChoices(facts(all.slice(0, 5).map((x) => x.item.id)))) {
      expect(learnLabelProblems(labelOf(c, c.preset))).toEqual([])
      expect(learnLabelProblems(labelOf(c, "own"))).toEqual([])
    }
  })
})

describe("the sides", () => {
  const [on] = learnChoices(facts([withVia.item.id]))
  const [off] = learnChoices(facts([without.item.id]))

  it("gives the source of the item and then own, or only own", () => {
    expect(sidesOf(on as NonNullable<typeof on>)).toEqual([withVia.item.via?.path, "own"])
    expect(sidesOf(off as NonNullable<typeof off>)).toEqual(["own"])
  })

  it("says Own, Coursera or the title of the source", () => {
    expect(sideWord("own")).toBe("Own")
    expect(sideWord(withVia.item.via?.path ?? "")).toBe("Coursera")
    expect(sideWord("progit")).toBe("Pro Git")
    expect(sideWord("nothing/known")).toBe("nothing/known")
  })

  it("colours Coursera blue, own in the colour of the subject and another source in its grey", () => {
    expect(sideColour(withVia.item.via?.path ?? "", "#123456")).toBe(COURSERA_BLUE)
    expect(sideColour("own", "#123456")).toBe("#123456")
    expect(sideColour("progit", "#123456")).toMatch(/^#[0-9a-f]{6}$/i)
    expect(sideColour("nothing/known", "#123456")).toBe("#6b7280")
  })

  it("makes the label that Start sends", () => {
    expect(labelOf(on as NonNullable<typeof on>, "own")).toEqual({ what: "item:" + withVia.item.id, via: "own", kind: "first" })
  })
})
describe("the review groups: tier, subject, region, item", () => {
  const subject = (id: string) => {
    const found = LEARN_INDEX.subjects.find((x) => x.id === id)
    if (found === undefined) throw new Error("the content needs " + id)
    return found
  }
  const python = subject("python")
  const git = subject("git")
  const ids = (n: number, of: typeof python) => (of.regions[n]?.items ?? []).map((i) => i.id)
  const pyA = ids(0, python)
  const pyB = ids(1, python)
  const pyC = ids(2, python)
  const gtA = ids(0, git)
  // Python A and B and Git A are finished, the first item of Python C is started, and NumPy, pandas and the rest are not touched.
  const done = [...pyA, ...pyB, ...gtA]
  const choices = learnChoices(facts([pyC[0] ?? ""], done))
  const groups = reviewGroups(choices)

  it("has no group when nothing is finished, and a started item is not in any group", () => {
    expect(reviewGroups([])).toEqual([])
    expect(reviewGroups(learnChoices(facts([pyC[0] ?? ""])))).toEqual([])
  })

  it("puts all the content in Tier 1 for now, named Tier 1, and lists no other tier", () => {
    expect(choices.every((c) => c.tier === OPEN_TIER)).toBe(true)
    expect(groups.map((t) => [t.key, t.name])).toEqual([["1", "Tier 1"]])
  })

  it("lists only the subjects that have a finished item, in the order of the content (a subject that is not started is not there)", () => {
    expect(groups[0]?.subjects.map((x) => x.key)).toEqual(["python", "git"])
    expect(groups[0]?.subjects.map((x) => x.name)).toEqual([python.name, git.name])
  })

  it("lists only the regions that have a finished item, and a region with only a started item is not there", () => {
    expect(groups[0]?.subjects[0]?.regions.map((r) => r.key)).toEqual([python.regions[0]?.key, python.regions[1]?.key])
    expect(groups[0]?.subjects[1]?.regions.map((r) => r.key)).toEqual([git.regions[0]?.key])
  })

  it("keeps the items of a region in the order of the content, each with the kind review, and a half finished region lists only the finished ones", () => {
    expect(groups[0]?.subjects[0]?.regions[0]?.choices.map((c) => c.id)).toEqual(pyA)
    const some = reviewGroups(learnChoices(facts([], [pyA[3] ?? "", pyA[1] ?? ""])))
    expect(some[0]?.subjects[0]?.regions[0]?.choices.map((c) => c.id)).toEqual([pyA[1], pyA[3]])
    for (const t of groups) for (const x of t.subjects) for (const r of x.regions) for (const c of r.choices) expect(c.kind).toBe("review")
  })

  it("counts add up from the items to the subject to the tier, and no finished item is lost or doubled", () => {
    expect(groups[0]?.subjects.map((x) => x.count)).toEqual([pyA.length + pyB.length, gtA.length])
    expect(groups[0]?.count).toBe(done.length)
    const listed = groups.flatMap((t) => t.subjects.flatMap((x) => x.regions.flatMap((r) => r.choices.map((c) => c.id))))
    expect([...listed].sort()).toEqual([...done].sort())
  })

  it("names a region by its id and its name, takes the colour of its subject, and leaves the choices as before (same keys, started first)", () => {
    expect(groups[0]?.subjects[0]?.regions[0]).toMatchObject({ id: python.regions[0]?.id, name: python.regions[0]?.n })
    expect(groups[0]?.subjects[0]?.colour).toBe(choices.find((c) => c.id === pyA[0])?.colour)
    expect(choices.map((c) => c.key)).toEqual([(pyC[0] ?? "") + ":first", ...all.filter((x) => done.includes(x.item.id)).map((x) => x.item.id + ":review")])
  })

  it("makes a group for another tier of its own, after Tier 1, only when a choice is in it", () => {
    const two = choices.map((c) => (c.id === gtA[0] ? { ...c, tier: 2 } : c))
    expect(reviewGroups(two).map((t) => [t.key, t.count])).toEqual([
      ["1", done.length - 1],
      ["2", 1],
    ])
    expect(reviewGroups(two.slice().reverse()).map((t) => t.key)).toEqual(["1", "2"])
  })
})

describe("reviewView: where the list is, checked against the groups as they are now", () => {
  const python = LEARN_INDEX.subjects.find((x) => x.id === "python")
  if (python === undefined) throw new Error("the content needs Python")
  const first = (n: number) => python.regions[n]?.items.map((i) => i.id) ?? []
  const choices = learnChoices(facts([], [...first(0), ...first(1)]))
  const groups = reviewGroups(choices)
  const regionA = python.regions[0]?.key ?? ""
  const regionC = python.regions[2]?.key ?? ""

  it("is the first screen for an empty path or one that matches nothing", () => {
    for (const path of [[], ["9"], ["1x", "python"], ["python"]]) {
      expect(reviewView(groups, path)).toEqual({ path: [], tier: null, subject: null, region: null })
    }
  })

  it("follows a path as deep as it goes", () => {
    expect(reviewView(groups, ["1"]).tier?.key).toBe("1")
    expect(reviewView(groups, ["1", "python"]).subject?.key).toBe("python")
    const full = reviewView(groups, ["1", "python", regionA])
    expect(full.path).toEqual(["1", "python", regionA])
    expect(full.region?.choices.map((c) => c.id)).toEqual(first(0))
  })

  it("falls back to the level above when a place is gone (a region with nothing finished, a subject that is not there)", () => {
    expect(reviewView(groups, ["1", "python", regionC]).path).toEqual(["1", "python"])
    expect(reviewView(groups, ["1", "numpy", "numpy/NP-A"]).path).toEqual(["1"])
    expect(reviewView(reviewGroups([]), ["1", "python", regionA]).path).toEqual([])
  })

  it("gives the place of a choice, and that place exists in the groups", () => {
    const c = choices.find((x) => x.id === first(1)[0])
    expect(c).toBeDefined()
    expect(reviewPlace(c as NonNullable<typeof c>)).toEqual(["1", "python", python.regions[1]?.key])
    expect(reviewView(groups, reviewPlace(c as NonNullable<typeof c>)).region?.choices.map((x) => x.id)).toEqual(first(1))
  })
})
// AB:TIMER.TESTS:END
