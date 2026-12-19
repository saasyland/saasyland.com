import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/use-pending-license-view"

import { Card, CardContent, CardFooter } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CardHeaderPending } from "~/src/presentation/components/custom/app/card-header-pending"
import { MachineUsagePending } from "~/src/presentation/components/custom/app/machine-usage-pending"
import { TextLinesPending } from "~/src/presentation/components/custom/app/text-lines-pending"

export const LicenseSummaryPending = (): JSX.Element => {
  const view = usePendingLicenseView()

  if (!view.hasLicense) {
    return (
      <Card className="lg:col-span-3">
        <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Skeleton className="size-10 shrink-0 rounded-lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <Skeleton className="h-lh w-56 max-w-full scale-y-70 text-body" />
            <Skeleton className="h-lh w-80 max-w-full scale-y-70 text-body-sm" />
          </div>
          <Skeleton className="h-7 w-28 rounded-md" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="lg:col-span-1">
      <CardHeaderPending hasAction />
      <CardContent className="flex flex-1 flex-col justify-end gap-3">
        {view.hasActivations && <MachineUsagePending />}
        {!view.hasActivations && <TextLinesPending className="text-body-sm" />}
      </CardContent>
      <CardFooter>
        <Skeleton className="h-7 w-36 rounded-md" />
      </CardFooter>
    </Card>
  )
}
