// AB:LEARN.GATE-FRAME:START
// The contents list of a paper gate (Packet F2, DECISIONS_LEARN.md 19y): which entry is current. The page that draws the list is src/components/LearnGateFrame.tsx.
// The entry that is current when the page has been scrolled so far: the last one whose top has passed a line (the caller puts it 30 percent down the window), none before the first has, and the last one when the page is at its end (a short last section may never reach the line). A top that is null is an entry whose place is not on the page (yet): it is passed over.
export function currentEntry(tops: readonly (number | null)[], line: number, atEnd: boolean): number {
  if (atEnd) return tops.length - 1
  let on = -1
  tops.forEach((top, i) => {
    if (top !== null && top <= line) on = i
  })
  return on
}
// A click on an entry of the list is remembered, a pin, so that the list can say the entry that was clicked and not the one the page rule gives. Without it the shut answer (a short section in the last 280 px of the page) can never be shown: the page can only go to its end, and at the end the entry that is current is the last one.
// The pin is not told where the page will end (the height of a page that draws its sections when they come near changes while it scrolls); it is watched. It has arrived when the place it was going to is at its stop (index: the entry, stop: how far under the top of the scroller the page puts a place it scrolls to, in px), or when the page is at its end and the place is further down than the page can go. Once arrived it holds for as long as the page stays where it arrived, and it ends the moment the page moves away. At the end of the page a place that is above its stop is not an arrival, so a pin that was left behind cannot light an entry that is out of sight.
export type Pin = { index: number; stop: number; at: "place" | "end" | null }
// place: the top of the entry's place under the top of the scroller (null: the place is not on the page). Gives the pin as it is now, or null when it has ended.
export function settlePin(pin: Pin, place: number | null, atEnd: boolean): Pin | null {
  const gap = place === null ? null : place - pin.stop
  const atPlace = gap !== null && Math.abs(gap) <= 2
  const further = gap !== null && gap > 2
  if (pin.at === null) return { ...pin, at: atPlace ? "place" : atEnd && further ? "end" : null }
  if (pin.at === "place") return atPlace ? pin : null
  return atEnd ? pin : null
}
// The entry a pin says is current, or null when there is no pin or it has not arrived (the page rule, currentEntry, decides then).
export function pinnedEntry(pin: Pin | null): number | null {
  return pin !== null && pin.at !== null ? pin.index : null
}
// AB:LEARN.GATE-FRAME:END
