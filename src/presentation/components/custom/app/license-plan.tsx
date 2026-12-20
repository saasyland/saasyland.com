import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { LicenseManagement } from "~/src/presentation/components/custom/app/license-management"
import { LicensePurchase } from "~/src/presentation/components/custom/app/license-purchase"

const route = getRouteApi("/app/license")

export const LicensePlan = (): JSX.Element | undefined => {
  const { checkoutId = "" } = route.useSearch()

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  if (license?.status === LICENSE_STATUS.ACTIVE) {
    return <LicenseManagement />
  }

  if (checkoutId.length > 0) {
    return
  }

  return <LicensePurchase />
}
