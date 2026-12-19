import { type JSX, Suspense, useId } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { ArrowUpRight } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { LICENSE_ACTIVATION_LIMITS, type LicenseTier } from "~/src/modules/license/license.constants"
import { type getUpgradePrice, upgradePriceQuery } from "~/src/modules/license/use-cases/get-upgrade-price"

import { CheckoutButton } from "~/src/presentation/components/custom/app/checkout-button"
import { CheckoutNotice } from "~/src/presentation/components/custom/app/checkout-notice"
import { UpgradeOfferPending } from "~/src/presentation/components/custom/app/upgrade-offer-pending"

type Upgrade = NonNullable<Awaited<ReturnType<typeof getUpgradePrice>>["upgrade"]>

const UpgradeSection = ({ tier, upgrade }: Readonly<{ tier: LicenseTier; upgrade: Upgrade }>): JSX.Element => {
  const tTier = useTranslations("components.custom.pricing")
  const t = useTranslations("pages.license.upgrade")
  const format = useFormatter()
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
            <span className="text-price text-foreground tabular-nums">{format.number(upgrade.amount, CURRENCY_FORMAT)}</span>
            <span className="text-spec text-muted-foreground">{t("period")}</span>
          </p>
          <p className="mt-2 text-body-sm text-pretty text-muted-foreground">
            {t("breakdown", {
              ...names,
              credit: format.number(upgrade.credit, CURRENCY_FORMAT),
              price: format.number(upgrade.price, CURRENCY_FORMAT),
            })}
          </p>
          <p className="mt-4 max-w-[60ch] text-body-sm text-pretty text-foreground">
            {t("key", { from: LICENSE_ACTIVATION_LIMITS[upgrade.fromTier], to: LICENSE_ACTIVATION_LIMITS[tier] })}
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

const UpgradeUnavailable = ({ tier }: Readonly<{ tier: LicenseTier }>): JSX.Element => {
  const tTier = useTranslations("components.custom.pricing")
  const t = useTranslations("pages.license.upgrade")
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className="rounded-lg border border-border bg-card p-6 md:p-8">
      <h2 className="flex items-center gap-2 text-title text-balance text-foreground" id={headingId}>
        <ArrowUpRight aria-hidden className="size-5 shrink-0 text-ring" strokeWidth={2} />
        {t("title", { tier: tTier(`tiers.${tier}.name`) })}
      </h2>
      <output className="mt-2 block max-w-[60ch] text-body-sm text-pretty text-muted-foreground">{t("unavailable")}</output>
    </section>
  )
}

const UpgradeCard = ({ tier }: Readonly<{ tier: LicenseTier }>): JSX.Element | false => {
  const price = useSuspenseQuery(upgradePriceQuery({ tier })).data

  if ("unavailable" in price) {
    return <UpgradeUnavailable tier={tier} />
  }

  return price.upgrade !== undefined && <UpgradeSection tier={tier} upgrade={price.upgrade} />
}

export const UpgradeOffer = ({ tier }: Readonly<{ tier: LicenseTier }>): JSX.Element => (
  <Suspense fallback={<UpgradeOfferPending />}>
    <UpgradeCard tier={tier} />
  </Suspense>
)
