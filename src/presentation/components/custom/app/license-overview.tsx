import type { JSX } from "react"

import { type QueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"

import { CheckoutActivation } from "~/src/presentation/components/custom/app/checkout-activation"
import { ChosenTier } from "~/src/presentation/components/custom/app/chosen-tier"
import { loadLicenseSummary } from "~/src/presentation/components/custom/app/license-summary"
import { UpgradeOffer } from "~/src/presentation/components/custom/app/upgrade-offer"

const route = getRouteApi("/app/")

export const loadLicenseOverview = ({ queryClient }: { readonly queryClient: QueryClient }): Promise<unknown> =>
  Promise.all([loadLicenseSummary({ queryClient }), queryClient.query({ ...currentLicenseKeyQuery, staleTime: "static" })])

export const LicenseOverview = (): JSX.Element => {
  const { checkoutId, tier } = route.useSearch()

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  const hasActiveLicense = license?.status === LICENSE_STATUS.ACTIVE

  return (
    <>
      {checkoutId !== undefined && <CheckoutActivation checkoutId={checkoutId} tier={tier} />}
      {checkoutId === undefined && !hasActiveLicense && tier !== undefined && <ChosenTier tier={tier} />}
      {checkoutId === undefined && hasActiveLicense && tier !== undefined && <UpgradeOffer tier={tier} />}
    </>
  )
}
