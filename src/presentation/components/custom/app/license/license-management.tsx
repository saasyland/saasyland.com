import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"

import { hasIssuedKey } from "~/src/modules/license/license.utils"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { GetStarted } from "~/src/presentation/components/custom/app/license/get-started"
import { LicenseActivations } from "~/src/presentation/components/custom/app/license/license-activations"
import { LicenseCard } from "~/src/presentation/components/custom/app/license/license-card"
import { LicenseCommands } from "~/src/presentation/components/custom/app/license/license-commands"
import { LicenseDetails } from "~/src/presentation/components/custom/app/license/license-details"
import { WithdrawalCard } from "~/src/presentation/components/custom/app/license/withdrawal-card"

import { LICENSE_PAGE_GRID_CLASS } from "~/src/presentation/styles/classes/license"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.APP.LICENSE)

export const LicenseManagement = (): JSX.Element => {
  const { checkoutId } = route.useSearch()

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  return (
    <div className={LICENSE_PAGE_GRID_CLASS}>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
        <LicenseCard />
        {hasIssuedKey(license) && <LicenseActivations polarLicenseKeyId={license.polarLicenseKeyId} tier={license.tier} />}
        {!checkoutId && <GetStarted includesKey={false} />}
        <LicenseCommands />
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <LicenseDetails />
        <WithdrawalCard />
      </div>
    </div>
  )
}
