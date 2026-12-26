import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CheckoutNoticePending } from "~/src/presentation/components/custom/app/license/checkout-notice-pending"
import { TextLinesPending } from "~/src/presentation/components/custom/app/text-lines-pending"

export const ChosenTierPending = (): JSX.Element => (
  <div className="overflow-hidden rounded-lg border border-ring/40 bg-card">
    <div className="grid gap-x-10 gap-y-7 p-6 md:p-8 lg:grid-cols-[1fr_18rem] lg:items-end">
      <div>
        <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-title" />
        <TextLinesPending className="mt-2 text-body-sm" />
        <div className="mt-6 flex items-baseline gap-2">
          <Skeleton className="h-lh w-24 scale-y-70 text-price" />
          <Skeleton className="h-lh w-16 scale-y-70 text-spec" />
        </div>
      </div>
      <Skeleton className="h-11 w-full rounded-md" />
    </div>
    <div className="border-t border-border px-6 py-4 md:px-8">
      <CheckoutNoticePending />
    </div>
  </div>
)
