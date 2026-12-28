import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/license/use-pending-license-view"

import { CheckoutActivationPending } from "~/src/presentation/components/custom/app/license/checkout-activation-pending"
import { ChosenTierPending } from "~/src/presentation/components/custom/app/license/chosen-tier-pending"
import { GetStartedPending } from "~/src/presentation/components/custom/app/license/get-started-pending"
import { UpgradeOfferPending } from "~/src/presentation/components/custom/app/license/upgrade-offer-pending"

export const LicenseOverviewPending = (): JSX.Element => {
  const view = usePendingLicenseView()

  return (
    <>
      {view.isAwaitingPayment && <CheckoutActivationPending />}
      {view.hasPaymentActivated && <GetStartedPending includesKey />}
      {view.showsChosenTier && <ChosenTierPending />}
      {view.showsUpgrade && <UpgradeOfferPending />}
    </>
  )
}
