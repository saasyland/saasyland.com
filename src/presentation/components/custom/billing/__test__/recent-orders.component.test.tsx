import type { JSX } from "react"

import { QueryClient } from "@tanstack/react-query"
import { screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { JSON_NULL } from "~/src/platform/testing/lib/json-null"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { type OrderStatus, RECENT_ORDERS_LIMIT } from "~/src/modules/order/order.constants"
import { recentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { RecentOrdersPending } from "~/src/presentation/components/custom/billing/billing-pending"
import { RecentOrders, loadRecentOrders } from "~/src/presentation/components/custom/billing/recent-orders"

import messages from "~/messages/en-US/components.custom.recent-orders.json"
import billingMessages from "~/messages/en-US/pages.billing.json"
import { ROUTES } from "~/src/routes"

const orderOf = ({ index, status = POLAR_ORDER_STATUS.PAID }: { readonly index: number; readonly status?: OrderStatus }) => ({
  checkoutId: JSON_NULL,
  description: `Order ${String(index)}`,
  id: `order-${String(index)}`,
  invoiceNumber: JSON_NULL,
  placedAt: new Date(Date.UTC(2026, 10, 20 - index)),
  refunded: { amount: 0, currency: DEFAULT_CURRENCY_CODE },
  status,
  total: { amount: 249, currency: DEFAULT_CURRENCY_CODE },
})

const renderOrders = ({
  orders,
  ui = <RecentOrders />,
}: {
  readonly orders: ReturnType<typeof orderOf>[] | undefined
  readonly ui?: JSX.Element
}) => {
  const queryClient = new QueryClient()
  if (orders !== undefined) {
    queryClient.setQueryData(recentOrdersQuery.queryKey, { orders })
  }

  return renderWithRouter({
    queryClient,
    router: createTestRouter({ path: ROUTES.APP.INDEX }),
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={getTestMessages("en-US")} timeZone={I18N.DEFAULT_TIMEZONE}>
        {ui}
      </IntlProvider>
    ),
  })
}

describe("recent orders", () => {
  it("lists the newest orders with their date, amount and status, and links to billing", () => {
    renderOrders({
      orders: [
        orderOf({ index: 1 }),
        orderOf({ index: 2, status: POLAR_ORDER_STATUS.REFUNDED }),
        orderOf({ index: 3 }),
        orderOf({ index: 4 }),
      ],
    })

    const items = screen.getAllByRole("listitem")

    const [newest, refunded] = items
    if (newest === undefined || refunded === undefined) {
      throw new Error("The recent orders did not render")
    }

    expect(items).toHaveLength(RECENT_ORDERS_LIMIT)
    expect(within(newest).getByText("Order 1")).toBeVisible()
    expect(within(newest).getByText("Nov 19, 2026")).toBeVisible()
    expect(within(newest).getByText("$249.00")).toBeVisible()
    expect(within(refunded).getByText(billingMessages.orders.status.refunded)).toBeVisible()
    expect(screen.getByRole("link", { name: messages.all })).toHaveAttribute("href", ROUTES.APP.BILLING)
  })

  it("says there are no orders yet and points to the pricing", () => {
    renderOrders({ orders: [] })

    expect(screen.getByText(messages.none.title)).toBeVisible()
    expect(screen.getByRole("link", { name: messages.none.action })).toHaveAttribute(
      "href",
      `${ROUTES.HOME}#${MARKETING_SECTION_IDS.PRICING}`,
    )
  })

  it("draws a row per order it will show, or the empty state", () => {
    const { container, unmount } = renderOrders({ orders: undefined, ui: <RecentOrdersPending /> })
    expect(container.querySelectorAll(".divide-y > div")).toHaveLength(RECENT_ORDERS_LIMIT)
    unmount()

    const empty = renderOrders({ orders: [], ui: <RecentOrdersPending /> })
    expect(empty.container.querySelectorAll(".divide-y > div")).toHaveLength(0)
    empty.unmount()

    const one = renderOrders({ orders: [orderOf({ index: 0 })], ui: <RecentOrdersPending /> })
    expect(one.container.querySelectorAll(".divide-y > div")).toHaveLength(1)
  })

  it("starts loading the orders without waiting for them", () => {
    const queryClient = new QueryClient()
    const query = vi.spyOn(queryClient, "query").mockResolvedValue({ orders: [] })

    loadRecentOrders({ queryClient })

    expect(query).toHaveBeenCalledWith(expect.objectContaining({ queryKey: recentOrdersQuery.queryKey }))
  })
})
