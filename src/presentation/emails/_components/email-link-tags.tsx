import type { JSX, ReactNode } from "react"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailLink } from "~/src/presentation/emails/_components/email-link"

export const emailLinkTag = (href: string): ((chunks: ReactNode) => JSX.Element) => {
  const tag = (chunks: ReactNode): JSX.Element => <EmailLink href={href}>{chunks}</EmailLink>

  return tag
}

export const CONTACT_EMAIL_TAGS = { email: CONTACT_EMAIL, mail: emailLinkTag(`mailto:${CONTACT_EMAIL}`) }
