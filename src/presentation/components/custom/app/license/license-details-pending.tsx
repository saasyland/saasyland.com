import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/license/use-pending-license-view"

import { Card, CardContent, CardFooter } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CardHeaderPending } from "~/src/presentation/components/custom/app/card-header-pending"

export const LicenseDetailsPending = (): JSX.Element => {
  const view = usePendingLicenseView()

  return (
    <Card>
      <CardHeaderPending hasDescription={false} />
      <CardContent className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-body-sm">
        <Skeleton className="h-lh w-16 scale-y-70" />
        <Skeleton className="h-lh w-20 scale-y-70 justify-self-end" />
        <Skeleton className="h-lh w-24 scale-y-70" />
        <Skeleton className="h-lh w-6 scale-y-70 justify-self-end" />
      </CardContent>
      <CardFooter className="flex-col items-start gap-3">
        <Skeleton className="h-7 w-36 rounded-md" />
        {view.hasActiveLicense && <Skeleton className="h-lh w-44 scale-y-70 text-spec" />}
      </CardFooter>
    </Card>
  )
}
