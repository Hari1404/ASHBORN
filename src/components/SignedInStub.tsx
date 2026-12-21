import { useEffect, useState } from "react"
import AppMenu from "@/components/AppMenu"
import CalendarScreen from "@/components/CalendarScreen"
import DarkVeil from "@/components/DarkVeil"
import FloorsScreen from "@/components/FloorsScreen"
import GuideScreen from "@/components/GuideScreen"
import OverviewBackground from "@/components/OverviewBackground"
import OverviewHome from "@/components/OverviewHome"
import OverviewHud from "@/components/OverviewHud"
import TimerScreen from "@/components/TimerScreen"
import { supabase } from "@/lib/supabase"
import { LITE_LEVEL } from "@/lib/lite"
import { SCREENS, useScreen } from "@/lib/screens"
import { warmTimerScreen } from "@/lib/timerWarmup"
import "../auth.css"

// AB:AUTH.STUB:START
// TEMPORARY screen shown after a sign in. It is thrown away when the real app shell is built.
// The background of a screen that has no screen of its own yet is Dark Veil (the fallback below; every screen of the list has its own screen since the Calendar, so no address reaches it today). It sits in the same ab-bg box, with the same lite mode, as the front page. See CONNECTIONS.md C23.
// The background of the Overview (the default screen: #overview, no address, or an address that is no screen) is Gradient ASCII with the sound of its intro, made by OverviewBackground (the OVERVIEW rows of CODE_MAP.md), NOT Dark Veil and NOT in the ab-bg box. See CONNECTIONS.md C59.
// On the Overview two things sit on top of that background (OverviewHud, CODE_MAP.md OVERVIEW.HUD, CONNECTIONS.md C60): the countdown to April 14 in the top right corner and "Today in Pro Timer" along the bottom. Between them stands the glass panel OverviewHome (CODE_MAP.md OVERVIEW.HOME, CONNECTIONS.md C108): the name of the screen, the email, Sign out and what was done today. The main element carries data-screen="overview" on the Overview, which the css of the panel keys on.
// The title is the name of the screen chosen in the menu (the list is in src/lib/screens.ts); only the fallback shows it. The menu (AppMenu) sits BESIDE the main element, not inside it, see CONNECTIONS.md C25.
// The Calendar screen (#calendar) is a real screen: CalendarScreen (CODE_MAP.md CALENDAR.SCREEN) is shown instead of the placeholder, with its own plain css background (no Dark Veil, no title line, no Sign out button), and AppMenu sits beside it in the same way. See CONNECTIONS.md C118.
// The Guide (#guide, with its sub-addresses) is a real screen since Packet 12B: GuideScreen (CODE_MAP.md GUIDE.SCREEN) draws the Learn screen inside the TV screen and owns the Prove trip, and AppMenu sits beside it in the same way. It has no Dark Veil, no title line and no Sign out button. See CONNECTIONS.md C65.
// The Floors screen (#floors, Packet 13D) is a real screen too: FloorsScreen (CODE_MAP.md FLOORS.SCREEN) is shown instead of this placeholder, with its own plain black background (no Dark Veil, no title line, no Sign out button), and AppMenu sits beside it in the same way. See CONNECTIONS.md C106.
// The Pro Timer screen (#timer) is a real screen: when it is chosen, TimerScreen is shown instead of this placeholder. It has its own plain black background (no Dark Veil), and AppMenu sits beside it in the same way. See CONNECTIONS.md C30.
// Once, a moment after the first picture, whichever screen is shown, the warm-up of the Pro Timer runs (src/lib/timerWarmup.ts): the font of the digits, the connection to the database and the WebGL 2 check are done early, so the timer screen opens quickly. A page that was opened straight on the Pro Timer does not warm the database, because that screen reads it itself at once. When this temporary screen is thrown away, the call moves to the real app shell. See CONNECTIONS.md C44.
export default function SignedInStub({ email }: { email: string }) {
  const screen = useScreen()
  const [firstScreen] = useState(screen)
  useEffect(() => {
    warmTimerScreen(firstScreen !== "timer")
  }, [firstScreen])
  const title = SCREENS.find((s) => s.id === screen)?.label ?? ""
  const signOut = () => void supabase?.auth.signOut()
  if (screen === "timer") {
    return (
      <>
        <TimerScreen />
        <AppMenu />
      </>
    )
  }
  if (screen === "guide") {
    return (
      <>
        <GuideScreen />
        <AppMenu />
      </>
    )
  }
  if (screen === "calendar") {
    return (
      <>
        <CalendarScreen />
        <AppMenu />
      </>
    )
  }
  if (screen === "floors") {
    return (
      <>
        <FloorsScreen />
        <AppMenu />
      </>
    )
  }
  const placeholder = (
    <main className="ab-stub" data-screen={screen === "overview" ? "overview" : undefined}>
      {screen === "overview" ? (
        <>
          <OverviewBackground />
          <OverviewHud />
          <OverviewHome title={title} email={email} onSignOut={signOut} />
        </>
      ) : (
        <>
          <div className="ab-bg" data-lite={LITE_LEVEL > 0 ? "on" : undefined}>
            <DarkVeil
              hueShift={0}
              noiseIntensity={0.11}
              scanlineIntensity={0}
              speed={LITE_LEVEL === 2 ? 0 : 0.8}
              scanlineFrequency={0.5}
              warpAmount={5}
              resolutionScale={1}
              lightMode={false}
            />
          </div>
          <p className="ab-stub-title">{title}</p>
          <p className="ab-stub-line">{email}</p>
          <p className="ab-stub-note">Temporary placeholder. The real screen comes later.</p>
          <button className="ab-stub-button" type="button" onClick={signOut}>
            Sign out
          </button>
        </>
      )}
    </main>
  )
  return (
    <>
      {placeholder}
      <AppMenu />
    </>
  )
}
// AB:AUTH.STUB:END
