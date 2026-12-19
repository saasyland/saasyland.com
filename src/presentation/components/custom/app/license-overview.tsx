import type { JSX } from "react"

import { type QueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useSearch } from "@tanstack/react-router"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"

import { CheckoutActivation } from "~/src/presentation/components/custom/app/checkout-activation"
import { ChosenTier } from "~/src/presentation/components/custom/app/chosen-tier"
import { loadLicenseSummary } from "~/src/presentation/components/custom/app/license-summary"
import { UpgradeOffer } from "~/src/presentation/components/custom/app/upgrade-offer"

export const loadLicenseOverview = ({ queryClient }: { readonly queryClient: QueryClient }): Promise<unknown> =>
  Promise.all([loadLicenseSummary({ queryClient }), queryClient.query({ ...currentLicenseKeyQuery, staleTime: "static" })])

export const LicenseOverview = (): JSX.Element | undefined => {
  const { checkoutId, tier } = useSearch({ strict: false })

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  if (checkoutId !== undefined) {
    return <CheckoutActivation checkoutId={checkoutId} tier={tier} />
  }

  if (tier === undefined) {
    return
  }

  return license?.status === LICENSE_STATUS.ACTIVE ? <UpgradeOffer tier={tier} /> : <ChosenTier tier={tier} />
}
