import type { CSSProperties } from "react"
import { useGateScene } from "@/lib/useGateScene"
import type { SceneBody, SceneState } from "@/lib/sceneRuntime"
import "@fontsource/alfa-slab-one/latin-400.css"
import "@fontsource/bitter/latin-400.css"
import "@fontsource/bitter/latin-600.css"
import "@fontsource/inconsolata/latin-400.css"
import "@fontsource/inconsolata/latin-600.css"
import "@/gateSceneBase.css"
import "@/gateScene7.css"
import "@/gatePaper.css"
import "@/gateTheme7.css"

// AB:LEARN.GATE-SCENE:START
// The scene of the hard gate PYG-7 "Counted": the FETE STALL, a shelf with the morning stock, a counter where orders are filled or refused one at a time, and three groups of customers (jam only, jam and pie, pie only, and NEITHER) (Packet F3, ported from the target file Python_gates_PYG-1_to_PYG-11.html, the markup of SCN[7] and FX['PYG-7']). Gate 7 is about dictionaries and sets: filling the orders in their order of arrival takes units off the stock (an order for more than is left, or for an item that does not exist, is refused), the same orders in the REVERSE order leave the same morning stock to start from, and each customer belongs to exactly one group.
// The page hands in the state of its Pass button (closed, ready, hold, done) and the scene draws it: closed and ready serve the ten orders one by one (0.85 s each, then 2.4 s of rest, then again), hold serves the same orders in reverse at 0.14 s each, done shows the finished stall with the three checks ticked (`instant` = the gate was already passed when the page opened, so the css draws it with no transition). The scene is decoration (aria-hidden). Every timer goes through the clock of src/lib/sceneRuntime.ts, which stop() clears. The shelf is drawn in JSX; the customers' chips are made here (they move from group to group, and the css animation of a chip is restarted each time it moves). The state of a part is a data attribute that the css reads (data-sold a unit that is gone, data-empty an item with none left, data-ok and data-no the stamp of the order); no class is toggled. Reduced motion shows the finished stall with the checks still open. Fonts are imported here, so only a page that shows this scene downloads them.
type Order = readonly [string, string, number] // customer, item, how many
const STOCK: Record<string, number> = { jam: 4, pie: 3, scone: 5, mug: 2 }
const ITEMS = Object.keys(STOCK)
const ORDERS: readonly Order[] = [
  ["Ines", "jam", 2],
  ["Jo", "pie", 2],
  ["Kofi", "jam", 3],
  ["Lena", "hat", 1],
  ["Jo", "pie", 2],
  ["Omar", "mug", 2],
  ["Ines", "pie", 1],
  ["Pia", "scone", 3],
  ["Omar", "mug", 1],
  ["Kofi", "jam", 2],
]
const CUSTOMERS = [...new Set(ORDERS.map((o) => o[0]))]

type Served = { order: Order; ok: boolean; why: "short" | "unknown"; left: Record<string, number> }
// Fills the orders one by one against the morning stock: an order is filled when the item exists and enough is left, else refused. `left` is what is left after the order.
function serve(orders: readonly Order[]): Served[] {
  const left: Record<string, number> = { ...STOCK }
  return orders.map((order) => {
    const item = order[1]
    const known = item in left
    const ok = known && (left[item] ?? 0) >= order[2]
    if (ok) left[item] = (left[item] ?? 0) - order[2]
    return { order, ok, why: known ? "short" : "unknown", left: { ...left } }
  })
}

// What the three checks add up to for the orders in their order of arrival.
const MORNING = serve(ORDERS)
const UNITS = ITEMS.reduce((a, n) => a + (STOCK[n] ?? 0), 0)
const LEFT = ITEMS.reduce((a, n) => a + (MORNING[MORNING.length - 1]?.left[n] ?? 0), 0)
const SOLD = MORNING.reduce((a, x) => a + (x.ok ? x.order[2] : 0), 0)
const FILLED = MORNING.filter((x) => x.ok).length
const REFUSED = MORNING.length - FILLED

function makeBody(root: HTMLElement): SceneBody {
  const all = <T extends HTMLElement>(sel: string): T[] => Array.from(root.querySelectorAll<T>(sel))
  const items = new Map(all(".ab-gs7-it").map((el) => [el.querySelector("b")?.textContent ?? "", el] as const))
  const who = root.querySelector<HTMLElement>(".ab-gs7-oc b")
  const what = root.querySelector<HTMLElement>(".ab-gs7-oc span")
  const stamp = root.querySelector<HTMLElement>(".ab-gs7-oc em")
  const latest = root.querySelector<HTMLElement>(".ab-gs7-tk")
  const groups = all(".ab-gs7-ve .ab-gs7-vc") // jam only, both, pie only
  const neither = root.querySelector<HTMLElement>(".ab-gs7-nn")
  const checks = all(".ab-gs7-ck p")
  const say = (el: Element | null | undefined, text: string | number): void => {
    if (el !== null && el !== undefined) el.textContent = String(text)
  }
  // The chips (one per customer) start in NEITHER. Chips from an earlier start of this scene are taken away first.
  groups.forEach((g) => g.replaceChildren())
  neither?.querySelectorAll("i").forEach((c) => c.remove())
  const chips = new Map<string, HTMLElement>()
  for (const name of CUSTOMERS) {
    const chip = document.createElement("i")
    chip.textContent = name
    chips.set(name, chip)
    neither?.appendChild(chip)
  }
  // Draws the stall after the first k orders of `list`; `label` is the line over the counter.
  const view = (list: Served[], k: number, label: string): void => {
    const last = k > 0 ? list[k - 1] : undefined
    const left = last?.left ?? STOCK
    for (const [name, shelf] of items) {
      const n = left[name] ?? 0
      Array.from(shelf.querySelectorAll("i")).forEach((unit, j) => unit.toggleAttribute("data-sold", j >= n))
      shelf.toggleAttribute("data-empty", n === 0)
    }
    const jam = new Set<string>()
    const pie = new Set<string>()
    for (const x of list.slice(0, k)) {
      if (!x.ok) continue
      if (x.order[1] === "jam") jam.add(x.order[0])
      if (x.order[1] === "pie") pie.add(x.order[0])
    }
    chips.forEach((chip, name) => {
      const inJam = jam.has(name)
      const inPie = pie.has(name)
      const to = inJam && inPie ? groups[1] : inJam ? groups[0] : inPie ? groups[2] : neither
      if (to !== null && to !== undefined && chip.parentNode !== to) {
        to.appendChild(chip)
        chip.style.animation = "none"
        void chip.offsetWidth
        chip.style.animation = ""
      }
    })
    if (stamp !== null) {
      stamp.toggleAttribute("data-ok", false)
      stamp.toggleAttribute("data-no", false)
      void stamp.offsetWidth
    }
    if (last !== undefined) {
      say(who, last.order[0])
      say(what, `${last.order[1]} \u00d7 ${last.order[2]}`)
      say(stamp, last.ok ? "FILLED" : last.why.toUpperCase())
      stamp?.toggleAttribute("data-ok", last.ok)
      stamp?.toggleAttribute("data-no", !last.ok)
    } else {
      say(who, "next customer")
      say(what, "\u2026")
      say(stamp, "")
    }
    say(latest, label + (k > 0 ? ` \u00b7 order ${k} of ${list.length}` : ""))
  }
  // The three checks: open, or ticked with the sums of the morning.
  const check = (ticked: boolean): void => {
    checks.forEach((p) => say(p.querySelector("i"), ticked ? "\u2713" : "?"))
    say(checks[0]?.querySelector("span"), ticked ? `Units ${UNITS} = ${LEFT} left + ${SOLD} sold` : "morning units = left + sold")
    say(checks[1]?.querySelector("span"), ticked ? `Orders ${FILLED} + ${REFUSED} = ${ORDERS.length}` : "filled + refused = all orders")
    say(checks[2]?.querySelector("span"), ticked ? `Groups hold all ${CUSTOMERS.length} customers once` : "groups hold every customer once")
  }
  return (state, clock, reduce) => {
    const idle = (): void => {
      check(false)
      if (reduce) {
        view(MORNING, MORNING.length, "ARRIVAL ORDER")
        return
      }
      let k = 0
      const next = (): void => {
        view(MORNING, k, "ARRIVAL ORDER")
        if (k >= MORNING.length) {
          clock.after(idle, 2400)
          return
        }
        k++
        clock.after(next, 850)
      }
      next()
    }
    // The same orders in the reverse order: the stall starts from the same morning stock.
    const hold = (): void => {
      check(false)
      const backwards = serve(ORDERS.slice().reverse())
      let k = 0
      const next = (): void => {
        view(backwards, k, "REVERSE ORDER \u00b7 SAME MORNING STOCK")
        if (k < backwards.length) {
          k++
          clock.after(next, 140)
        }
      }
      next()
    }
    const done = (): void => {
      view(MORNING, MORNING.length, `MORNING STOCK ${UNITS} UNITS IN ${ITEMS.length} ITEMS \u00b7 UNTOUCHED`)
      check(true)
    }
    if (state === "done") done()
    else if (state === "hold" && !reduce) hold()
    else idle()
  }
}

export type GateScene7Props = { state: SceneState; instant?: boolean }

export default function GateScene7({ state, instant = false }: GateScene7Props) {
  const rootRef = useGateScene(state, makeBody)
  return (
    <div ref={rootRef} className="ab-gs ab-gs7" data-s={state} data-instant={instant ? "true" : undefined} aria-hidden="true">
      <div className="ab-gs7-aw">
        <b>FETE STALL</b>
      </div>
      <div className="ab-gs7-g">
        <div className="ab-gs7-sh">
          {ITEMS.map((name) => (
            <div key={name} className="ab-gs7-it">
              <b>{name}</b>
              <span>
                {Array.from({ length: STOCK[name] ?? 0 }, (_, j) => (
                  <i key={j} />
                ))}
              </span>
            </div>
          ))}
        </div>
        <div>
          <div className="ab-gs7-oc">
            <b />
            <span />
            <em />
          </div>
          <p className="ab-gs7-tk" />
        </div>
        <div>
          <div className="ab-gs7-ve">
            <div className="ab-gs7-vc" />
            <div className="ab-gs7-vc" />
            <div className="ab-gs7-vc" />
          </div>
          <p className="ab-gs7-nn">
            <small>NEITHER</small>
          </p>
        </div>
      </div>
      <div className="ab-gs7-ck">
        <p style={{ "--ab-gs7-k": 0 } as CSSProperties}>
          <i />
          <span />
        </p>
        <p style={{ "--ab-gs7-k": 1 } as CSSProperties}>
          <i />
          <span />
        </p>
        <p style={{ "--ab-gs7-k": 2 } as CSSProperties}>
          <i />
          <span />
        </p>
      </div>
    </div>
  )
}
// AB:LEARN.GATE-SCENE:END
