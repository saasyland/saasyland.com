import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"

import { CheckoutNotice } from "~/src/presentation/components/custom/app/license/checkout-notice"
import { ComparedTiers } from "~/src/presentation/components/custom/app/license/compared-tiers"
import { LicenseTiers } from "~/src/presentation/components/custom/app/license/license-tiers"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.APP.LICENSE)

export const OfferedTiers = (): JSX.Element => {
  const hasChosenTier = route.useSearch({ select: ({ tier }) => Boolean(tier) })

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
