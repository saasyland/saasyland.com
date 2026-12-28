import { type JSX, useId } from "react"

import { useTranslations } from "use-intl/react"

import type { License } from "~/src/modules/license/license.types"

import { CheckoutButton } from "~/src/presentation/components/custom/app/license/checkout-button"
import { CheckoutNotice } from "~/src/presentation/components/custom/app/license/checkout-notice"
import { Price } from "~/src/presentation/components/custom/pricing/price"
import { RegionalLabel } from "~/src/presentation/components/custom/pricing/regional-label"

export const ChosenTier = ({ tier }: Readonly<{ tier: License["select"]["tier"] }>): JSX.Element => {
  const tTier = useTranslations("components.custom.pricing")
  const t = useTranslations("pages.license.chosen")
  const headingId = useId()

  const name = tTier(`tiers.${tier}.name`)

  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-lg border border-ring/40 bg-card">
      <div className="grid gap-x-10 gap-y-7 p-6 md:p-8 lg:grid-cols-[1fr_18rem] lg:items-end">
        <div>
          <h2 className="text-title text-balance text-foreground" id={headingId}>
            {t("title", { tier: name })}
          </h2>
          <p className="mt-2 max-w-[60ch] text-body-sm text-pretty text-muted-foreground">{t("description", { tier: name })}</p>
          <p className="mt-6 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-price text-foreground tabular-nums">
              <Price tier={tier} />
            </span>{" "}
            <span className="text-spec text-muted-foreground">{tTier(`tiers.${tier}.period`)}</span> <RegionalLabel />
          </p>
        </div>
        <CheckoutButton featured tier={tier}>
          {t("continue")}
        </CheckoutButton>
      </div>
      <div className="border-t border-border px-6 py-4 md:px-8">
        <CheckoutNotice />
      </div>
    </section>
  )
}
