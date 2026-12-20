import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const StatFiguresPending = (): JSX.Element => (
  <dd className="flex flex-col gap-1.5">
    <Skeleton className="h-lh w-24 scale-y-70 text-headline-support" />
    <Skeleton className="h-lh w-40 max-w-full scale-y-70 text-spec" />
  </dd>
)
