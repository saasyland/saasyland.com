import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/license/use-pending-license-view"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"

import { CardHeaderPending } from "~/src/presentation/components/custom/app/card-header-pending"
import { LicenseCardInactivePending } from "~/src/presentation/components/custom/app/license/license-card-inactive-pending"
import { LicenseCardKeyPending } from "~/src/presentation/components/custom/app/license/license-card-key-pending"

export const LicenseCardPending = (): JSX.Element => {
  const view = usePendingLicenseView()

  return (
    <Card>
      <CardHeaderPending />
      <CardContent className="flex flex-col items-start gap-3">
        {view.hasActiveLicense ? <LicenseCardKeyPending /> : <LicenseCardInactivePending />}
      </CardContent>
    </Card>
  )
}
