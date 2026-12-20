import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"

import { CheckoutNotice } from "~/src/presentation/components/custom/app/checkout-notice"
import { ComparedTiers } from "~/src/presentation/components/custom/app/compared-tiers"
import { LicenseTiers } from "~/src/presentation/components/custom/app/license-tiers"

const route = getRouteApi("/app/license")

export const OfferedTiers = (): JSX.Element => {
  const hasChosenTier = route.useSearch({ select: ({ tier = "" }) => tier.length > 0 })

  if (hasChosenTier) {
    return <ComparedTiers />
  }

  return (
    <>
      <LicenseTiers />
      <CheckoutNotice />
    </>
  )
}
