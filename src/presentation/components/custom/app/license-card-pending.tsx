import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/use-pending-license-view"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CardHeaderPending } from "~/src/presentation/components/custom/app/card-header-pending"
import { CommandLinePending } from "~/src/presentation/components/custom/app/command-line-pending"

export const LicenseCardPending = (): JSX.Element => {
  const view = usePendingLicenseView()

  return (
    <Card>
      <CardHeaderPending />
      <CardContent className="flex flex-col items-start gap-3">
        {view.hasActiveLicense && <CommandLinePending />}
        {view.hasActiveLicense && <Skeleton className="h-7 w-28 rounded-md" />}
        {!view.hasActiveLicense && <Skeleton className="h-lh w-3/4 scale-y-70 text-sm" />}
        {!view.hasActiveLicense && (
          <div className="flex flex-wrap items-center gap-3">
            <Skeleton className="h-7 w-36 rounded-md" />
            <Skeleton className="h-7 w-28 rounded-md" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
