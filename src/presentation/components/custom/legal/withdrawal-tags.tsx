import type { ReactNode } from "react"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"

import { LegalLink } from "~/src/presentation/components/custom/legal/legal-link"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const WITHDRAWAL_TAGS = {
  days: REFUND_TERMS.WITHDRAWAL_DAYS,
  email: CONTACT_EMAIL,
  withdrawal: (chunks: ReactNode) => <LegalLink to={ROUTES.WITHDRAWAL}>{chunks}</LegalLink>,
}
