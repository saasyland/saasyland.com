import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/use-pending-license-view"

import { CheckoutActivationPending } from "~/src/presentation/components/custom/app/checkout-activation-pending"
import { ChosenTierPending } from "~/src/presentation/components/custom/app/chosen-tier-pending"
import { GetStartedPending } from "~/src/presentation/components/custom/app/get-started-pending"
import { LicenseActivationsPending } from "~/src/presentation/components/custom/app/license-activations-pending"
import { LicenseCardPending } from "~/src/presentation/components/custom/app/license-card-pending"
import { LicenseCommandsPending } from "~/src/presentation/components/custom/app/license-commands-pending"
import { LicenseDetailsPending } from "~/src/presentation/components/custom/app/license-details-pending"
import { LicenseOfferPending } from "~/src/presentation/components/custom/app/license-offer-pending"
import { UpgradeOfferPending } from "~/src/presentation/components/custom/app/upgrade-offer-pending"
import { WithdrawalCardPending } from "~/src/presentation/components/custom/app/withdrawal-card-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"

export const LICENSE_PAGE_GRID_CLASS = "grid items-start gap-6 lg:grid-cols-3"

export const AppLicensePending = (): JSX.Element => {
  const view = usePendingLicenseView()

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8">
      <PageHeaderPending />
      {view.isAwaitingPayment && <CheckoutActivationPending />}
      {view.hasPaymentActivated && <GetStartedPending includesKey />}
      {view.showsChosenTier && <ChosenTierPending />}
      {view.showsUpgrade && <UpgradeOfferPending />}
      {view.showsLicense && (
        <div className={LICENSE_PAGE_GRID_CLASS}>
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
            <LicenseCardPending />
            {view.hasActivations && <LicenseActivationsPending />}
            {view.hasActiveLicense && !view.isAwaitingPayment && <GetStartedPending includesKey={false} />}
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
