import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { currentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"
import { currentSubscriptionsQuery } from "~/src/modules/subscription/use-cases/get-current-subscriptions"

import { useEmailVerification } from "~/src/hooks/use-email-verification"

import { CustomerPortalButton } from "~/src/presentation/components/custom/billing/customer-portal-button"

export const ManageBillingButton = (): JSX.Element | undefined => {
  const { orders } = useSuspenseQuery(currentOrdersQuery).data
  const { subscriptions } = useSuspenseQuery(currentSubscriptionsQuery).data
  const { unconfirmedEmail } = useEmailVerification()

  if (unconfirmedEmail !== undefined || orders.length + subscriptions.length === 0) {
    return
  }

  return <CustomerPortalButton />
}
