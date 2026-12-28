import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/license/use-pending-license-view"

import { CheckoutActivationPending } from "~/src/presentation/components/custom/app/license/checkout-activation-pending"
import { ChosenTierPending } from "~/src/presentation/components/custom/app/license/chosen-tier-pending"
import { GetStartedPending } from "~/src/presentation/components/custom/app/license/get-started-pending"
import { LicenseActivationsPending } from "~/src/presentation/components/custom/app/license/license-activations-pending"
import { LicenseCardPending } from "~/src/presentation/components/custom/app/license/license-card-pending"
import { LicenseCommandsPending } from "~/src/presentation/components/custom/app/license/license-commands-pending"
import { LicenseDetailsPending } from "~/src/presentation/components/custom/app/license/license-details-pending"
import { LicenseOfferPending } from "~/src/presentation/components/custom/app/license/license-offer-pending"
import { UpgradeOfferPending } from "~/src/presentation/components/custom/app/license/upgrade-offer-pending"
import { WithdrawalCardPending } from "~/src/presentation/components/custom/app/license/withdrawal-card-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

import { LICENSE_PAGE_GRID_CLASS } from "~/src/presentation/styles/classes/license"

export const AppLicensePending = (): JSX.Element => {
  const view = usePendingLicenseView()

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8">
      <PageHeaderPending />
      {view.isAwaitingPayment && <CheckoutActivationPending />}
      {view.hasPaymentActivated && <GetStartedPending includesKey />}
      {view.showsChosenTier && <ChosenTierPending />}
      {view.showsUpgrade && <UpgradeOfferPending />}
      {view.license && !view.isActivating && (
        <div className={LICENSE_PAGE_GRID_CLASS}>
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
            <LicenseCardPending />
            {view.hasActivations && <LicenseActivationsPending />}
            {view.isManaging && <GetStartedPending includesKey={false} />}
            {view.hasActiveLicense && <LicenseCommandsPending />}
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <LicenseDetailsPending />
            {view.hasActiveLicense && <WithdrawalCardPending />}
          </div>
        </div>
      )}
      {view.isBuying && <LicenseOfferPending />}
    </div>
  )
}
