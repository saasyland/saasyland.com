import type { JSX } from "react"

import { usePendingBilling } from "~/src/hooks/license/use-pending-billing"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { BillingHistoryPending } from "~/src/presentation/components/custom/billing/billing-history-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

export const AppBillingPending = (): JSX.Element => {
  const { hasHistory } = usePendingBilling()

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeaderPending />
        {hasHistory && <Skeleton className="h-7 w-32 rounded-md" />}
      </div>
      <BillingHistoryPending />
    </div>
  )
}
