import type { ReactNode } from "react"

import { Link } from "@tanstack/react-router"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"

import { LEGAL_LINK_CLASS } from "~/src/presentation/styles/classes/links"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const WITHDRAWAL_TAGS = {
  days: REFUND_TERMS.WITHDRAWAL_DAYS,
  email: CONTACT_EMAIL,

  withdrawal: (chunks: ReactNode) => (
    <Link className={LEGAL_LINK_CLASS} to={ROUTES.WITHDRAWAL}>
      {chunks}
    </Link>
  ),
}
