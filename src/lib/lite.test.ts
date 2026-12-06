// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

// The lite level is read ONCE, when the module is loaded (src/lib/lite.ts, CONNECTIONS.md C22), so every test loads a fresh copy of the module with the page address and the pointer it wants.
async function levelWith(search: string, coarse: boolean | "no matchMedia"): Promise<number> {
  vi.resetModules()
  window.history.replaceState(null, "", "/" + search)
  if (coarse === "no matchMedia") vi.stubGlobal("matchMedia", undefined)
  else vi.stubGlobal("matchMedia", (query: string) => ({ matches: coarse && query === "(pointer: coarse)" }))
  return (await import("./lite")).LITE_LEVEL
}

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState(null, "", "/")
})

describe("LITE_LEVEL", () => {
  it("is 0 (the full look) on a screen with a mouse, and 1 on a touch screen", async () => {
    expect(await levelWith("", false)).toBe(0)
    expect(await levelWith("", true)).toBe(1)
  })

  it("can be forced by the page address, whatever the pointer is", async () => {
    expect(await levelWith("?lite=0", true)).toBe(0)
    expect(await levelWith("?lite=1", false)).toBe(1)
    expect(await levelWith("?lite=2", false)).toBe(2)
  })

  it("ignores a value that is not a level", async () => {
    expect(await levelWith("?lite=3", false)).toBe(0)
    expect(await levelWith("?lite=abc", true)).toBe(1)
  })

  it("is 0 where there is no matchMedia at all (it must not throw when the module is loaded), and the address can still force a level there", async () => {
    expect(await levelWith("", "no matchMedia")).toBe(0)
    expect(await levelWith("?lite=2", "no matchMedia")).toBe(2)
  })
})
