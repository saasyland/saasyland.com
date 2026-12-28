import type { JSX, ReactNode } from "react"

import { Link } from "@tanstack/react-router"
import { BadgeCheck, FlaskConical, Receipt, RotateCcw } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { PRICING } from "~/src/modules/_core/constants/pricing"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"

import { ROUTES } from "~/src/routes"

const TRUST_TAGS = {
  days: REFUND_TERMS.WITHDRAWAL_DAYS,

  refunds: (chunks: ReactNode) => (
    <Link
      className="underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      to={ROUTES.REFUNDS}
    >
      {chunks}
    </Link>
  ),
}

const TRUST_ICONS = { beta: FlaskConical, merchant: BadgeCheck, refund: RotateCcw, tax: Receipt } as const

export const PricingTrust = (): JSX.Element => {
  const t = useTranslations("components.custom.pricing.trust")

  return (
    <ul className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {PRICING.TRUST_ITEMS.map((id) => {
        const Icon = TRUST_ICONS[id]

        return (
          <li className="flex items-start gap-3" key={id}>
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-ring" strokeWidth={1.75} />
            <span className="text-body-sm text-pretty text-muted-foreground">{t.rich(id, TRUST_TAGS)}</span>
          </li>
        )
      })}
    </ul>
  )
}
