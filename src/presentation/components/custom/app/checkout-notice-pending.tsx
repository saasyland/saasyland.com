import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const CheckoutNoticePending = (): JSX.Element => (
  <div className="flex max-w-[72ch] flex-col gap-1.5 text-spec leading-relaxed">
    <Skeleton className="h-lh w-full scale-y-70" />
    <Skeleton className="h-lh w-3/4 scale-y-70" />
    <Skeleton className="h-lh w-1/2 scale-y-70" />
  </div>
)
