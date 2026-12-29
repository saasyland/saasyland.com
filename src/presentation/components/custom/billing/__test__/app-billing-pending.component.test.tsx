import type { ReactElement } from "react"

import { QueryClient } from "@tanstack/react-query"
import { cleanup } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import type { Order } from "~/src/modules/order/order.types"
import { currentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"
import type { Subscription } from "~/src/modules/subscription/subscription.types"
import { currentSubscriptionsQuery } from "~/src/modules/subscription/use-cases/get-current-subscriptions"

import { busyMarkup } from "~/src/lib/testing/lib/skeleton"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { AppPending } from "~/src/presentation/components/custom/app/app-pending"
import { AppBillingPending } from "~/src/presentation/components/custom/billing/app-billing-pending"

import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

const SELECTORS = {
  CARD: "[data-slot=card]",
  INVOICE: String.raw`.h-7.w-20`,
  MANAGE: String.raw`.h-7.w-32`,
  ROW: String.raw`.divide-y > div`,
} as const

const orderOf = (id: string): Order["currentOrder"] => ({
  checkoutId: null,
  description: "Starter kit",
  id,
  invoiceNumber: null,
  placedAt: new Date("2026-11-19T09:00:00.000Z"),
  refunded: { amount: 0, currency: DEFAULT_CURRENCY.CODE },
  status: POLAR.ORDER_STATUS.PAID,
  total: { amount: 49, currency: DEFAULT_CURRENCY.CODE },
})

const subscriptionOf = (id: string): Subscription["current"] => ({
  cancelAtPeriodEnd: false,
  currentPeriodEnd: new Date("2026-12-16T10:00:00.000Z"),
  endedAt: null,
  id,
  price: { amount: 19, currency: DEFAULT_CURRENCY.CODE },
  productName: "Team plan",
  recurringInterval: POLAR.RECURRING_INTERVAL.MONTH,
  recurringIntervalCount: 1,
  status: POLAR.SUBSCRIPTION_STATUS.ACTIVE,
})

const renderAt = ({
  cache,
  path,
  ui,
}: {
  readonly cache?: {
    readonly orders: readonly string[]
    readonly subscriptions: readonly string[]
  }
  readonly path: string
  readonly ui: ReactElement
}) => {
  const queryClient = new QueryClient()
  if (cache) {
    queryClient.setQueryData(currentOrdersQuery.queryKey, { orders: cache.orders.map((id) => orderOf(id)) })
    queryClient.setQueryData(currentSubscriptionsQuery.queryKey, { subscriptions: cache.subscriptions.map((id) => subscriptionOf(id)) })
  }

  return renderWithRouter({ queryClient, router: createTestRouter({ path, routeTree }), ui }).container
}

describe("billing skeleton", () => {
  it.each([ROUTES.APP.BILLING, "/pl-PL/app/billing"])("is the skeleton the app layout shows at %s", (path) => {
    const page = busyMarkup(renderAt({ path, ui: <AppBillingPending /> }))
    cleanup()
    const container = renderAt({ path, ui: <AppPending /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })

  it("draws one empty orders card before the first visit has loaded anything", () => {
    const container = renderAt({ path: ROUTES.APP.BILLING, ui: <AppBillingPending /> })

    expect(container.querySelectorAll(SELECTORS.CARD)).toHaveLength(1)
    expect(container.querySelectorAll(SELECTORS.ROW)).toHaveLength(0)
    expect(container.querySelector(SELECTORS.MANAGE)).toBeNull()
  })

  it("mirrors the orders and subscriptions already loaded, with the portal button and an invoice button per order", () => {
    const container = renderAt({ cache: { orders: ["a", "b"], subscriptions: ["c"] }, path: ROUTES.APP.BILLING, ui: <AppBillingPending /> })

    expect(container.querySelectorAll(SELECTORS.CARD)).toHaveLength(2)
    expect(container.querySelectorAll(SELECTORS.ROW)).toHaveLength(3)
    expect(container.querySelectorAll(SELECTORS.INVOICE)).toHaveLength(2)
    expect(container.querySelector(SELECTORS.MANAGE)).not.toBeNull()
  })
})
