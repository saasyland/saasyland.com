import type { JSX } from "react"

import { CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const PaymentsCardHeaderPending = (): JSX.Element => (
  <CardHeader className="border-b">
    <Skeleton className="h-lh w-32 scale-y-70 text-base leading-snug" />
    <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-sm" />
  </CardHeader>
)
