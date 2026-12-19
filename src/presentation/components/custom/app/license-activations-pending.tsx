import type { JSX } from "react"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CardHeaderPending } from "~/src/presentation/components/custom/app/card-header-pending"

export const LicenseActivationsPending = (): JSX.Element => (
  <Card>
    <CardHeaderPending />
    <CardContent className="flex flex-col gap-4">
      <div className="flex max-w-md flex-col gap-2">
        <div className="flex justify-between text-body-sm">
          <Skeleton className="h-lh w-16 scale-y-70" />
          <Skeleton className="h-lh w-24 scale-y-70" />
        </div>
        <Skeleton className="h-1 w-full rounded-full" />
      </div>
      <Skeleton className="h-36 w-full rounded-lg" />
    </CardContent>
  </Card>
)
