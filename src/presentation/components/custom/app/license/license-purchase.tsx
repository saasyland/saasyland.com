import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { LICENSE_PAGE_GRID_CLASS } from "~/src/presentation/components/custom/app/license/app-license-pending"
import { LicenseCard } from "~/src/presentation/components/custom/app/license/license-card"
import { LicenseDetails } from "~/src/presentation/components/custom/app/license/license-details"
import { LicenseOffer } from "~/src/presentation/components/custom/app/license/license-offer"

export const LicensePurchase = (): JSX.Element => {
  const { license } = useSuspenseQuery(currentLicenseQuery).data

  return (
    <>
      {license && (
        <div className={LICENSE_PAGE_GRID_CLASS}>
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
            <LicenseCard />
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <LicenseDetails />
          </div>
        </div>
      )}
      <LicenseOffer />
    </>
  )
}
