import type { JSX } from "react"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { TextLinesPending } from "~/src/presentation/components/custom/app/text-lines-pending"

export const WithdrawalCardPending = (): JSX.Element => (
  <Card>
    <CardHeader>
      <Skeleton className="h-lh w-24 scale-y-70 text-base leading-snug" />
      <Skeleton className="h-lh w-80 max-w-full scale-y-70 text-sm" />
    </CardHeader>
    <CardContent className="flex flex-col items-start gap-4">
      <TextLinesPending className="text-sm" />
      <Skeleton className="h-7 w-52 rounded-md" />
    </CardContent>
  </Card>
)
