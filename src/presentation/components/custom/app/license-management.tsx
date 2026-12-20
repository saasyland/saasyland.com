import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"

import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { hasIssuedKey } from "~/src/lib/license-summary"

import { LICENSE_PAGE_GRID_CLASS } from "~/src/presentation/components/custom/app/app-license-pending"
import { GetStarted } from "~/src/presentation/components/custom/app/get-started"
import { LicenseActivations } from "~/src/presentation/components/custom/app/license-activations"
import { LicenseCard } from "~/src/presentation/components/custom/app/license-card"
import { LicenseCommands } from "~/src/presentation/components/custom/app/license-commands"
import { LicenseDetails } from "~/src/presentation/components/custom/app/license-details"
import { WithdrawalCard } from "~/src/presentation/components/custom/app/withdrawal-card"

const route = getRouteApi("/app/license")

export const LicenseManagement = (): JSX.Element => {
  const { checkoutId = "" } = route.useSearch()

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  return (
    <div className={LICENSE_PAGE_GRID_CLASS}>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
        <LicenseCard />
        {hasIssuedKey(license) && <LicenseActivations polarLicenseKeyId={license.polarLicenseKeyId} tier={license.tier} />}
        {checkoutId.length === 0 && <GetStarted includesKey={false} />}
        <LicenseCommands />
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <LicenseDetails />
        <WithdrawalCard />
      </div>
    </div>
  )
}
