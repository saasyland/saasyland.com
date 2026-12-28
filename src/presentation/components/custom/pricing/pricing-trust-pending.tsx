import type { JSX } from "react"

import { PRICING } from "~/src/modules/_core/constants/pricing"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { TextLinesPending } from "~/src/presentation/components/custom/app/text-lines-pending"

export const PricingTrustPending = (): JSX.Element => (
  <div className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
    {PRICING.TRUST_ITEMS.map((item) => (
      <div className="flex items-start gap-3" key={item}>
        <Skeleton className="mt-0.5 size-4 shrink-0" />
        <TextLinesPending className="text-body-sm" />
      </div>
    ))}
  </div>
)
