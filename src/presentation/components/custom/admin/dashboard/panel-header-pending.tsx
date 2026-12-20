import type { JSX } from "react"

import { CardAction, CardDescription, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const PanelHeaderPending = ({ hasAction = true }: { readonly hasAction?: boolean }): JSX.Element => (
  <CardHeader>
    <Skeleton className="h-lh w-40 scale-y-70 text-base" />
    <CardDescription className="flex flex-col">
      <Skeleton className="h-lh w-full max-w-96 scale-y-70" />
      <Skeleton className="h-lh w-2/3 scale-y-70" />
    </CardDescription>
    {hasAction && (
      <CardAction>
        <Skeleton className="h-7 w-18 rounded-md" />
      </CardAction>
    )}
  </CardHeader>
)
