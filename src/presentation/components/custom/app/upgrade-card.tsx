import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import type { LicenseTier } from "~/src/modules/license/license.constants"
import { upgradePriceQuery } from "~/src/modules/license/use-cases/get-upgrade-price"

import { UpgradeSection } from "~/src/presentation/components/custom/app/upgrade-section"
import { UpgradeUnavailable } from "~/src/presentation/components/custom/app/upgrade-unavailable"

export const UpgradeCard = ({ tier }: { readonly tier: LicenseTier }): JSX.Element | undefined => {
  const price = useSuspenseQuery(upgradePriceQuery({ tier })).data

  if ("unavailable" in price) {
    return <UpgradeUnavailable tier={tier} />
  }

  if (!price.upgrade) {
    return
  }

  return <UpgradeSection tier={tier} upgrade={price.upgrade} />
}
