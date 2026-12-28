import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/license/use-pending-license-view"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CheckoutNoticePending } from "~/src/presentation/components/custom/app/license/checkout-notice-pending"
import { PricingTiersPending } from "~/src/presentation/components/custom/pricing/pricing-tiers-pending"

export const OfferedTiersPending = (): JSX.Element => {
  const { showsChosenTier } = usePendingLicenseView()

  if (showsChosenTier) {
    return <Skeleton className="h-lh w-32 scale-y-70 text-body-sm" />
  }

  return (
    <>
      <PricingTiersPending />
      <CheckoutNoticePending />
    </>
  )
}
