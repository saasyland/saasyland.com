import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { TextLinesPending } from "~/src/presentation/components/custom/app/text-lines-pending"

export const CheckoutActivationPending = (): JSX.Element => (
  <div className="flex items-start gap-5 rounded-lg border border-border bg-card p-6 md:p-8">
    <Skeleton className="size-11 shrink-0 rounded-full" />
    <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
      <Skeleton className="h-lh w-56 max-w-full scale-y-70 text-title" />
      <TextLinesPending className="text-body-sm" />
    </div>
  </div>
)
