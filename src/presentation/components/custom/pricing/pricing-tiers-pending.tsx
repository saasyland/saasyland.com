import type { JSX } from "react"

import { LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { PricingTrustPending } from "~/src/presentation/components/custom/pricing/pricing-trust-pending"
import { TierColumnPending } from "~/src/presentation/components/custom/pricing/tier-column-pending"

export const PricingTiersPending = (): JSX.Element => (
  <div className="@container">
    <div className="grid overflow-hidden rounded-lg border border-border @2xl:grid-cols-3">
      {LICENSE_TIERS.map((tier) => (
        <TierColumnPending key={tier} tier={tier} />
      ))}
    </div>
    <PricingTrustPending />
  </div>
)
