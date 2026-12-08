import { useCallback, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { LEAVE_NO, LEAVE_TITLE, LEAVE_YES, hostOf } from "@/lib/externalLink"

// AB:LEARN.EXTERNAL-LINK:START
// A link to another site that ASKS FIRST (Hari, 7 Dec: when a link is clicked it must ask "do you want to go there, yes or no" and not open the site at once).
// A click on the link (or Enter on it) does not leave: a small dialog says where the link goes (the site and the whole address) and has two buttons, "No" and "Yes, open it".
// "Yes, open it" opens the address in a new tab (no opener, no referrer); "No", Escape and a press outside the box close the dialog and give the focus back to the link.
// A middle click is asked about too. The menu of the right button is the browser's own and is not touched.
// The dialog sits on the page itself (a portal to document.body), above everything, and keeps the focus between its two buttons (Tab and Shift Tab swap them).
// "No" has the focus when it opens, so a stray Enter does not leave. Escape is taken before any other handler (the card behind it also goes back on Escape).
// There is no motion: the dialog is there at once, with reduced motion or without.
type Props = { href: string; className?: string; children: ReactNode }

type DialogProps = { href: string; onNo: () => void; onYes: () => void }

function LeaveDialog({ href, onNo, onYes }: DialogProps) {
  const titleId = useId()
  const bodyId = useId()
  const noRef = useRef<HTMLButtonElement>(null)
  const yesRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    noRef.current?.focus()
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault()
        event.stopImmediatePropagation()
        onNo()
        return
      }
      if (event.key === "Tab") {
        event.preventDefault()
        event.stopImmediatePropagation()
        const other = document.activeElement === noRef.current ? yesRef.current : noRef.current
        other?.focus()
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [onNo])
  return (
    <div
      className="ab-leave"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onNo()
      }}
    >
      <div className="ab-leave-box" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={bodyId}>
        <h2 className="ab-leave-title" id={titleId}>
          {LEAVE_TITLE}
        </h2>
        <p className="ab-leave-body" id={bodyId}>
          It opens in a new tab, on <b>{hostOf(href)}</b>.
        </p>
        <p className="ab-leave-url">{href}</p>
        <div className="ab-leave-row">
          <button ref={noRef} type="button" className="ab-leave-no" onClick={onNo}>
            {LEAVE_NO}
          </button>
          <button ref={yesRef} type="button" className="ab-leave-yes" onClick={onYes}>
            {LEAVE_YES}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ExternalLink({ href, className, children }: Props) {
  const [asking, setAsking] = useState(false)
  const linkRef = useRef<HTMLAnchorElement>(null)
  const ask = (event: MouseEvent<HTMLAnchorElement>): void => {
    if (event.type === "auxclick" && event.button !== 1) return
    event.preventDefault()
    setAsking(true)
  }
  const no = useCallback(() => {
    setAsking(false)
    linkRef.current?.focus()
  }, [])
  const yes = useCallback(() => {
    window.open(href, "_blank", "noopener,noreferrer")
    setAsking(false)
    linkRef.current?.focus()
  }, [href])
  return (
    <>
      <a ref={linkRef} className={className} href={href} target="_blank" rel="noopener noreferrer" onClick={ask} onAuxClick={ask}>
        {children}
      </a>
      {asking ? createPortal(<LeaveDialog href={href} onNo={no} onYes={yes} />, document.body) : null}
    </>
  )
}
// AB:LEARN.EXTERNAL-LINK:END
