import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/use-pending-license-view"

import { Card, CardContent, CardFooter } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CardHeaderPending } from "~/src/presentation/components/custom/app/card-header-pending"
import { CommandLinePending } from "~/src/presentation/components/custom/app/command-line-pending"

export const QuickStartPending = (): JSX.Element | undefined => {
  const view = usePendingLicenseView()

  if (!view.hasActiveLicense || view.isAwaitingPayment) {
    return
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeaderPending />
      <CardContent className="flex flex-1 flex-col justify-center">
        <CommandLinePending />
      </CardContent>
      <CardFooter className="gap-2">
        <Skeleton className="h-7 w-32 rounded-md" />
        <Skeleton className="h-7 w-24 rounded-md" />
      </CardFooter>
    </Card>
  )
}
