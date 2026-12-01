import { describe, expect, it } from "vitest"
import { learnLabelProblems } from "@/lib/learnLabel"
import { LEARN_INDEX, NO_FACTS, type LearnFacts } from "@/lib/learnRules"
import { COURSERA_BLUE, labelOf, learnChoices, sideColour, sideWord, sidesOf } from "@/lib/timerLearn"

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
// AB:TIMER.TESTS:END
