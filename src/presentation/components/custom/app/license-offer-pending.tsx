import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/use-pending-license-view"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CheckoutNoticePending } from "~/src/presentation/components/custom/app/checkout-notice-pending"
import { CourseUnlocksPending } from "~/src/presentation/components/custom/app/course-unlocks-pending"
import { PricingTiersPending } from "~/src/presentation/components/custom/app/pricing-tiers-pending"
import { TextLinesPending } from "~/src/presentation/components/custom/app/text-lines-pending"

export const LicenseOfferPending = (): JSX.Element => {
  const view = usePendingLicenseView()

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <Skeleton className="h-lh w-48 scale-y-70 text-title" />
        <TextLinesPending className="text-body-sm" />
      </div>
      {!view.showsChosenTier && <PricingTiersPending />}
      {!view.showsChosenTier && <CheckoutNoticePending />}
      {view.showsChosenTier && <Skeleton className="h-lh w-32 scale-y-70 text-body-sm" />}
      <CourseUnlocksPending />
    </div>
  )
}
