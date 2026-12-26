import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import type { LicenseTier } from "~/src/modules/license/license.constants"
import { upgradePriceQuery } from "~/src/modules/license/use-cases/get-upgrade-price"

import { UpgradeSection } from "~/src/presentation/components/custom/app/license/upgrade-section"
import { UpgradeUnavailable } from "~/src/presentation/components/custom/app/license/upgrade-unavailable"

export const UpgradeCard = ({ tier }: { readonly tier: LicenseTier }): JSX.Element | undefined => {
  const price = useSuspenseQuery(upgradePriceQuery({ tier })).data

  if (price.outcome === READ_OUTCOME.UNAVAILABLE) {
    return <UpgradeUnavailable tier={tier} />
  }

  if (price.outcome === READ_OUTCOME.NONE) {
    return
  }

  return <UpgradeSection tier={tier} upgrade={price.upgrade} />
}
