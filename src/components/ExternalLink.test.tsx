// @vitest-environment jsdom
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { LEAVE_NO, LEAVE_TITLE, LEAVE_YES, hostOf } from "@/lib/externalLink"
import ExternalLink from "./ExternalLink"

// The link that asks first (Hari, 7 Dec): a click does not leave; a dialog says where the link goes; only "Yes, open it" opens it.
const URL_A = "https://www.youtube.com/watch?v=abcdefghijk"
let root: Root | null = null
let container: HTMLElement | null = null
let openSpy: ReturnType<typeof vi.spyOn>

function show(): void {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() =>
    root?.render(
      <ExternalLink href={URL_A} className="x">
        Watch it
      </ExternalLink>,
    ),
  )
}
const link = () => document.querySelector<HTMLAnchorElement>("a.x") as HTMLAnchorElement
const box = () => document.querySelector<HTMLElement>(".ab-leave-box")
const button = (word: string) => [...document.querySelectorAll<HTMLButtonElement>(".ab-leave-box button")].find((b) => b.textContent === word) as HTMLButtonElement
function click(el: Element): MouseEvent {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true })
  act(() => {
    el.dispatchEvent(event)
  })
  return event
}
function press(el: Element | Window, key: string, shiftKey = false): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true })
  act(() => {
    el.dispatchEvent(event)
  })
  return event
}

beforeEach(() => {
  openSpy = vi.spyOn(window, "open").mockImplementation(() => null)
  show()
})
afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
  openSpy.mockRestore()
  document.body.innerHTML = ""
})

describe("hostOf", () => {
  it("is the site of an address without www, and the text itself when it is not an address", () => {
    expect(hostOf(URL_A)).toBe("youtube.com")
    expect(hostOf("https://docs.python.org/3/tutorial/")).toBe("docs.python.org")
    expect(hostOf("not an address")).toBe("not an address")
  })
})

describe("the link that asks first", () => {
  it("is a link to the address, for a new tab, with no opener and no referrer", () => {
    expect(link().getAttribute("href")).toBe(URL_A)
    expect(link().getAttribute("target")).toBe("_blank")
    expect(link().getAttribute("rel")).toBe("noopener noreferrer")
    expect(box()).toBeNull()
  })

  it("does not leave on a click: it asks, with the site and the whole address", () => {
    const event = click(link())
    expect(event.defaultPrevented).toBe(true)
    expect(openSpy).not.toHaveBeenCalled()
    expect(box()).not.toBeNull()
    expect(box()?.getAttribute("role")).toBe("dialog")
    expect(box()?.getAttribute("aria-modal")).toBe("true")
    expect(box()?.querySelector("h2")?.textContent).toBe(LEAVE_TITLE)
    expect(box()?.textContent).toContain("youtube.com")
    expect(box()?.querySelector(".ab-leave-url")?.textContent).toBe(URL_A)
    expect(box()?.parentElement?.parentElement).toBe(document.body)
  })

  it("opens nothing on No, closes, and gives the focus back to the link", () => {
    click(link())
    click(button(LEAVE_NO))
    expect(openSpy).not.toHaveBeenCalled()
    expect(box()).toBeNull()
    expect(document.activeElement).toBe(link())
  })

  it("opens the address in a new tab on Yes, with noopener and noreferrer, closes, and gives the focus back", () => {
    click(link())
    click(button(LEAVE_YES))
    expect(openSpy).toHaveBeenCalledTimes(1)
    expect(openSpy).toHaveBeenCalledWith(URL_A, "_blank", "noopener,noreferrer")
    expect(box()).toBeNull()
    expect(document.activeElement).toBe(link())
  })

  it("puts the focus on No when it opens, and Tab and Shift Tab swap the two buttons", () => {
    click(link())
    expect(document.activeElement).toBe(button(LEAVE_NO))
    expect(press(document.activeElement as Element, "Tab").defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(button(LEAVE_YES))
    press(document.activeElement as Element, "Tab", true)
    expect(document.activeElement).toBe(button(LEAVE_NO))
  })

  it("stays on Escape, and Escape does not reach the handlers behind it (the card goes back on Escape)", () => {
    const behind = vi.fn()
    window.addEventListener("keydown", behind)
    click(link())
    press(document.activeElement as Element, "Escape")
    window.removeEventListener("keydown", behind)
    expect(box()).toBeNull()
    expect(openSpy).not.toHaveBeenCalled()
    expect(behind).not.toHaveBeenCalled()
  })

  it("stays on a press outside the box, and keeps asking on a press inside it", () => {
    click(link())
    act(() => {
      box()?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
    })
    expect(box()).not.toBeNull()
    act(() => {
      document.querySelector(".ab-leave")?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
    })
    expect(box()).toBeNull()
    expect(openSpy).not.toHaveBeenCalled()
  })

  it("asks on a middle click too, and leaves the right button to the browser", () => {
    act(() => {
      link().dispatchEvent(new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 2 }))
    })
    expect(box()).toBeNull()
    const middle = new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 })
    act(() => {
      link().dispatchEvent(middle)
    })
    expect(middle.defaultPrevented).toBe(true)
    expect(box()).not.toBeNull()
    expect(openSpy).not.toHaveBeenCalled()
  })

  it("asks again the next time, and a second question is never open at once", () => {
    click(link())
    click(button(LEAVE_NO))
    click(link())
    expect(document.querySelectorAll(".ab-leave-box")).toHaveLength(1)
  })
})
