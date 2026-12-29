import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"

import { LICENSE } from "~/src/modules/license/license.constants"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { LicenseManagement } from "~/src/presentation/components/custom/app/license/license-management"
import { LicensePurchase } from "~/src/presentation/components/custom/app/license/license-purchase"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.APP.LICENSE)

export const LicensePlan = (): JSX.Element | undefined => {
  const { checkoutId } = route.useSearch()

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  if (license?.status === LICENSE.STATUS.ACTIVE) {
    return <LicenseManagement />
  }

  if (checkoutId) {
    return
  }

  return <LicensePurchase />
}
