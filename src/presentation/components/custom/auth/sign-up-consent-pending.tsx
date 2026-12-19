import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const SignUpConsentPending = (): JSX.Element => (
  <div className="flex flex-col text-body-sm">
    <Skeleton className="h-lh w-full scale-y-70" />
    <Skeleton className="h-lh w-1/4 scale-y-70" />
  </div>
)
