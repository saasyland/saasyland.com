import type { JSX } from "react"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const UserWithdrawalsPending = (): JSX.Element => (
  <Card>
    <CardHeader className="border-b">
      <Skeleton className="h-lh w-44 scale-y-70 text-base leading-snug" />
    </CardHeader>
    <CardContent>
      <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-sm" />
    </CardContent>
  </Card>
)
