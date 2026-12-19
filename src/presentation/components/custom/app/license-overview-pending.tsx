import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/use-pending-license-view"

import { CheckoutActivationPending } from "~/src/presentation/components/custom/app/checkout-activation-pending"
import { ChosenTierPending } from "~/src/presentation/components/custom/app/chosen-tier-pending"
import { GetStartedPending } from "~/src/presentation/components/custom/app/get-started-pending"
import { UpgradeOfferPending } from "~/src/presentation/components/custom/app/upgrade-offer-pending"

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
