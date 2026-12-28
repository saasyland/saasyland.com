import type { JSX } from "react"

import { usePendingBilling } from "~/src/hooks/license/use-pending-billing"

import { BillingCardPending } from "~/src/presentation/components/custom/billing/billing-card-pending"

export const BillingHistoryPending = (): JSX.Element => {
  const { orders, subscriptions } = usePendingBilling()

  return (
    <>
      {subscriptions.length > 0 && <BillingCardPending rows={subscriptions} />}
      <BillingCardPending hasAction rows={orders} />
    </>
  )
}
