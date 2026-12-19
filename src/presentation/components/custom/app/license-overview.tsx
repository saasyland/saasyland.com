import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useSearch } from "@tanstack/react-router"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { isLicenseTier } from "~/src/modules/license/license.upgrades"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { CheckoutActivation } from "~/src/presentation/components/custom/app/checkout-activation"
import { ChosenTier } from "~/src/presentation/components/custom/app/chosen-tier"
import { UpgradeOffer } from "~/src/presentation/components/custom/app/upgrade-offer"

export const LicenseOverview = (): JSX.Element | undefined => {
  const { checkoutId = "", tier } = useSearch({ strict: false })

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  if (checkoutId.length > 0) {
    return <CheckoutActivation checkoutId={checkoutId} tier={tier} />
  }

  if (!isLicenseTier(tier)) {
    return
  }

  if (license?.status === LICENSE_STATUS.ACTIVE) {
    return <UpgradeOffer tier={tier} />
  }

  return <ChosenTier tier={tier} />
}
