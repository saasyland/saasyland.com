import { type JSX, type ReactNode, useId } from "react"

import { Link, getRouteApi } from "@tanstack/react-router"
import { Check } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { LICENSE } from "~/src/modules/license/license.constants"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"

import { Price } from "~/src/presentation/components/custom/pricing/price"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.AUTH.SIGN_UP)

const PRICE_TAGS = {
  [LICENSE.TIER.AGENCY]: { price: () => <Price tier={LICENSE.TIER.AGENCY} /> },
  [LICENSE.TIER.COMPLETE]: { price: () => <Price tier={LICENSE.TIER.COMPLETE} /> },
  [LICENSE.TIER.CORE]: { price: () => <Price tier={LICENSE.TIER.CORE} /> },
}

const STEP_TAGS = {
  current: LICENSE.PURCHASE_STEP.ACCOUNT,
  step: (chunks: ReactNode) => <span className="font-medium text-foreground">{chunks}</span>,
  total: LICENSE.PURCHASE_STEP_COUNT,
}

const REFUND_TAGS = {
  days: REFUND_TERMS.WITHDRAWAL_DAYS,

  refunds: (chunks: ReactNode) => (
    <Link
      className="text-foreground underline underline-offset-4 transition-colors duration-200 ease-exp hover:text-muted-foreground"
      to={ROUTES.REFUNDS}
    >
      {chunks}
    </Link>
  ),
}

export const SignUpOrderSummary = (): JSX.Element => {
  const tTier = useTranslations("components.custom.pricing")
  const t = useTranslations("components.custom.sign-up-order-summary")
  const headingId = useId()
  const { redirect } = route.useSearch()

  const tier = licenseZodSchemas.redirectTier.parse(redirect)

  return (
    <section aria-labelledby={headingId} className="mt-6 rounded-lg border border-ring/40 bg-card p-5">
      <h2 className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-title text-foreground" id={headingId}>
        <span>{tTier(`tiers.${tier}.name`)}</span>{" "}
        <span className="flex items-baseline gap-2">
          <span className="tabular-nums">
            <Price tier={tier} />
          </span>{" "}
          <span className="text-spec font-normal text-muted-foreground">{tTier(`tiers.${tier}.period`)}</span>
        </span>
      </h2>
      <p className="mt-2 text-body-sm text-pretty text-muted-foreground">{t.rich("steps", { ...STEP_TAGS, ...PRICE_TAGS[tier] })}</p>
      <p className="mt-3 flex items-start gap-2.5 text-body-sm text-pretty text-muted-foreground">
        <Check aria-hidden className="mt-0.75 size-3.5 shrink-0 text-ring" strokeWidth={2.25} />
        <span>{t.rich("refund", REFUND_TAGS)}</span>
      </p>
    </section>
  )
}
