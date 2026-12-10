import { describe, expect, it } from "vitest"
import { TIER1_SUBJECTS } from "@/data/learn/tier1"

// The item links work (Hari, 7 Dec 2026, PLAN_ITEM_LINKS.md): the readings of the items grow by checkpoint. An item that is FINISHED holds
// at least one YouTube video and one page of notes or docs, and at most 5 links; every link has a note. This list says which items are
// finished: every item from the first one up to this id (in the order Learn teaches). A new checkpoint moves it on, and adds its links in
// the same change. Checkpoint 01 = PY-17, 02 = PY-34 (the pushed branch reached PY-27; the chat after PART1 moved it to PY-29), 03 part 1 = PY-38, part 2 = PY-44.
const LINKS_DONE_THROUGH = "NP-8"

const ITEMS = TIER1_SUBJECTS.flatMap((s) => s.regions.flatMap((r) => r.items))
const upTo = ITEMS.findIndex((i) => i.id === LINKS_DONE_THROUGH)
const FINISHED = upTo < 0 ? [] : ITEMS.slice(0, upTo + 1)
const kindOf = (r: { kind?: string }): string => r.kind ?? "docs"

// https://www.youtube.com/watch?v=<11 characters> with at most &t=<seconds>s
const YOUTUBE = /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}(&t=\d+s)?$/

describe("the links of the finished items", () => {
  it("knows the item that the list stops at", () => {
    expect(upTo).toBeGreaterThanOrEqual(0)
    expect(FINISHED.length).toBe(upTo + 1)
  })

  it("gives every finished item at least one video", () => {
    for (const item of FINISHED) {
      const videos = (item.src ?? []).filter((r) => kindOf(r) === "video")
      expect(videos.length, `${item.id} has no video`).toBeGreaterThanOrEqual(1)
    }
  })

  it("gives every finished item at least one page of notes or docs", () => {
    for (const item of FINISHED) {
      const pages = (item.src ?? []).filter((r) => kindOf(r) === "notes" || kindOf(r) === "docs")
      expect(pages.length, `${item.id} has no page of notes or docs`).toBeGreaterThanOrEqual(1)
    }
  })

  it("keeps every finished item at 5 links or fewer", () => {
    for (const item of FINISHED) expect((item.src ?? []).length, `${item.id} has too many links`).toBeLessThanOrEqual(5)
  })

  it("writes every video address as youtube.com/watch?v=<id>, with at most &t=<seconds>s", () => {
    for (const item of FINISHED) {
      for (const r of item.src ?? []) if (kindOf(r) === "video") expect(r.url, `${item.id}: ${r.url}`).toMatch(YOUTUBE)
    }
  })

  it("gives every link of a finished item a title and a note, and no address twice", () => {
    for (const item of FINISHED) {
      const urls = (item.src ?? []).map((r) => r.url)
      expect(new Set(urls).size, `${item.id} has the same address twice`).toBe(urls.length)
      for (const r of item.src ?? []) {
        expect(r.title.trim().length, `${item.id}: empty title`).toBeGreaterThan(0)
        expect(r.note.trim().length, `${item.id}: empty note`).toBeGreaterThan(0)
      }
    }
  })
})
