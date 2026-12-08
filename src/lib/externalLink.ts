// AB:LEARN.EXTERNAL-LINK:START
// The words and the one small function of the link that asks first (the component is src/components/ExternalLink.tsx, CONNECTIONS.md C98).
// They live here, not in the component file, so that the component file holds only the component.

// The site of an address without its "www.", for the words of the dialog; an address that cannot be read is shown as it is.
export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "")
  } catch {
    return url
  }
}

export const LEAVE_TITLE = "Go to this link?"
export const LEAVE_NO = "No"
export const LEAVE_YES = "Yes, open it"
// AB:LEARN.EXTERNAL-LINK:END
