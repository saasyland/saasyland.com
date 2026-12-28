import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useSearch } from "@tanstack/react-router"

import { LICENSE } from "~/src/modules/license/license.constants"
import { isLicenseTier } from "~/src/modules/license/license.utils"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { CheckoutActivation } from "~/src/presentation/components/custom/app/license/checkout-activation"
import { ChosenTier } from "~/src/presentation/components/custom/app/license/chosen-tier"
import { UpgradeOffer } from "~/src/presentation/components/custom/app/license/upgrade-offer"

export const LicenseOverview = (): JSX.Element | undefined => {
  const { checkoutId, tier } = useSearch({ strict: false })

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  if (checkoutId) {
    return <CheckoutActivation />
  }

  if (isLicenseTier(tier)) {
    return license?.status === LICENSE.STATUS.ACTIVE ? <UpgradeOffer tier={tier} /> : <ChosenTier tier={tier} />
  }
}
