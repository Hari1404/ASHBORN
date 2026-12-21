import type { CalendarBadge, CalendarIcon } from "@/lib/calendarLayers"

// AB:CALENDAR.BADGES:START
// The small signs on a day (DECISIONS_CALENDAR.md sections 4 and 8): one round badge for every CalendarBadge that the layers give for the day. The picture comes from the icon of the badge; a badge whose icon is not drawn here (a layer added later that brought none) shows its glyph, a short text, so a new layer needs no new picture. The look comes from data-tone (the colours of the level or of the floor verdict) and data-ring (the bathed ring) in calendar.css. The badges are hidden from a screen reader: the words of the day are in the label of the tile, from the same badges (text).
const ICON_PATHS: Record<CalendarIcon, React.ReactNode> = {
  water: <path fill="currentColor" d="M12 2.5c3.6 4.3 6.2 7.4 6.2 11A6.2 6.2 0 0 1 5.8 13.5c0-3.6 2.6-6.7 6.2-11z" />,
  sleep: <path fill="currentColor" d="M11 3.5a8.6 8.6 0 1 0 9.5 11.8A7.2 7.2 0 0 1 11 3.5z" />,
  face: (
    <>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="8.8" cy="10.2" r="1.4" fill="currentColor" />
      <circle cx="15.2" cy="10.2" r="1.4" fill="currentColor" />
      <path fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="M8 14.2q4 3.6 8 0" />
    </>
  ),
  floor: <path fill="currentColor" d="M12 2c1 4 6 6.5 6 12.2A6 6 0 0 1 6 14.2C6 11.3 7.6 9.6 9 8c.2 1.8.9 2.8 2 3.2C10.6 7.8 10.8 4.6 12 2z" />,
  oath: <path fill="currentColor" d="M12 2l8 3v6c0 5-3.4 8.6-8 11-4.6-2.4-8-6-8-11V5z" />,
  skip: <path fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" d="M5 6l7 6-7 6M12 6l7 6-7 6" />,
  miss: <path fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />,
}

// The icons that are followed by a number: the floor (also when the day was a skip or a miss) and the day of the Oath.
const WITH_NUMBER: readonly CalendarIcon[] = ["floor", "skip", "miss", "oath"]

export function CalendarIconPicture({ icon }: { icon: CalendarIcon }) {
  return (
    <svg viewBox="0 0 24 24" focusable="false">
      {ICON_PATHS[icon]}
    </svg>
  )
}

export default function CalendarBadges({ badges }: { badges: readonly CalendarBadge[] }) {
  if (badges.length === 0) return null
  return (
    <span className="ab-cal-badges" aria-hidden="true">
      {badges.map((badge) => {
        const icon = badge.icon !== undefined && ICON_PATHS[badge.icon] !== undefined ? badge.icon : undefined
        return (
          <span key={badge.key} className="ab-cal-bd" data-tone={badge.tone} data-ring={badge.ring ? "on" : undefined} data-kind={badge.icon ?? "glyph"}>
            {icon === undefined ? (
              <b>{badge.glyph}</b>
            ) : (
              <>
                <CalendarIconPicture icon={icon} />
                {WITH_NUMBER.includes(icon) && badge.glyph !== "" ? <b>{badge.glyph}</b> : null}
              </>
            )}
          </span>
        )
      })}
    </span>
  )
}
// AB:CALENDAR.BADGES:END
