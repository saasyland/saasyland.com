import { type JSX, useId } from "react"

import { ArrowUpRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { CheckoutButton } from "~/src/presentation/components/custom/app/license/checkout-button"
import { CheckoutNotice } from "~/src/presentation/components/custom/app/license/checkout-notice"

interface UpgradeSectionProps {
  readonly tier: License["select"]["tier"]
  readonly upgrade: License["upgradeOffer"]
}

export const UpgradeSection = ({ tier, upgrade }: UpgradeSectionProps): JSX.Element => {
  const tTier = useTranslations("components.custom.pricing")
  const t = useTranslations("pages.license.upgrade")
  const format = useFormat()
  const headingId = useId()

  const names = { from: tTier(`tiers.${upgrade.fromTier}.name`), tier: tTier(`tiers.${tier}.name`) }

  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-lg border border-ring/40 bg-card">
      <div className="grid gap-x-10 gap-y-7 p-6 md:p-8 lg:grid-cols-[1fr_18rem] lg:items-end">
        <div>
          <h2 className="flex items-center gap-2 text-title text-balance text-foreground" id={headingId}>
            <ArrowUpRight aria-hidden className="size-5 shrink-0 text-ring" strokeWidth={2} />
            {t("title", names)}
          </h2>
          <p className="mt-2 max-w-[60ch] text-body-sm text-pretty text-muted-foreground">{t("description", names)}</p>
          <p className="mt-6 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-price text-foreground tabular-nums">
              {format.currency({ amount: upgrade.amount, format: I18N.FORMATS.number.price })}
            </span>
            <span className="text-spec text-muted-foreground">{t("period")}</span>
          </p>
          <p className="mt-2 text-body-sm text-pretty text-muted-foreground">
            {t("breakdown", {
              ...names,
              credit: format.currency({ amount: upgrade.credit, format: I18N.FORMATS.number.price }),
              price: format.currency({ amount: upgrade.price, format: I18N.FORMATS.number.price }),
            })}
          </p>
          <p className="mt-4 max-w-[60ch] text-body-sm text-pretty text-foreground">
            {t("key", { from: LICENSE.ACTIVATION_LIMITS[upgrade.fromTier], to: LICENSE.ACTIVATION_LIMITS[tier] })}
          </p>
        </div>
        <CheckoutButton featured tier={tier}>
          {t("cta", names)}
        </CheckoutButton>
      </div>
      <div className="border-t border-border px-6 py-4 md:px-8">
        <CheckoutNotice />
      </div>
    </section>
  )
}
