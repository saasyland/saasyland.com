import type { JSX } from "react"

import { CardAction, CardDescription, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

interface CardHeaderPendingProps {
  readonly hasAction?: boolean
  readonly hasDescription?: boolean
}

export const CardHeaderPending = ({ hasAction = false, hasDescription = true }: CardHeaderPendingProps): JSX.Element => (
  <CardHeader>
    <Skeleton className="h-lh w-32 scale-y-70 text-base leading-snug" />
    {hasDescription && (
      <CardDescription>
        <Skeleton className="h-lh w-72 max-w-full scale-y-70" />
      </CardDescription>
    )}
    {hasAction && (
      <CardAction>
        <Skeleton className="h-5.5 w-14 rounded-md" />
      </CardAction>
    )}
  </CardHeader>
)
