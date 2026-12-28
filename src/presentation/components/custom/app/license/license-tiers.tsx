import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { MotionProvider } from "~/src/providers/motion-provider"

import { PRICING } from "~/src/modules/_core/constants/pricing"
import { LICENSE } from "~/src/modules/license/license.constants"

import { CheckoutButton } from "~/src/presentation/components/custom/app/license/checkout-button"
import { PricingTiers } from "~/src/presentation/components/custom/pricing/pricing-tiers"
import { PricingTrust } from "~/src/presentation/components/custom/pricing/pricing-trust"
import { RegionalPricing } from "~/src/presentation/components/custom/pricing/regional-pricing"
import { TierColumn } from "~/src/presentation/components/custom/pricing/tier-column"

export const LicenseTiers = (): JSX.Element => {
  const t = useTranslations("components.custom.pricing")

  return (
    <MotionProvider>
      <div className="@container">
        <RegionalPricing className="top-3" />
        <PricingTiers>
          {LICENSE.TIERS.map((tier) => (
            <TierColumn key={tier} tier={tier}>
              <CheckoutButton featured={tier === PRICING.FEATURED_TIER} tier={tier}>
                {t(`tiers.${tier}.cta`)}
              </CheckoutButton>
            </TierColumn>
          ))}
        </PricingTiers>
      </div>
      <PricingTrust />
    </MotionProvider>
  )
}
