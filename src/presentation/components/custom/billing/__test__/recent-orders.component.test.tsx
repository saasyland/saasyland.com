import type { JSX } from "react"

import { QueryClient } from "@tanstack/react-query"
import { screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { assert, describe, expect, it } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { ORDER } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { recentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { RecentOrders } from "~/src/presentation/components/custom/billing/recent-orders"
import { RecentOrdersPending } from "~/src/presentation/components/custom/billing/recent-orders-pending"

import messages from "~/messages/en-US/components.custom.recent-orders.json"
import billingMessages from "~/messages/en-US/pages.billing.json"
import { ROUTES } from "~/src/routes"

const orderOf = ({ index, status = POLAR.ORDER_STATUS.PAID }: { readonly index: number; readonly status?: Order["select"]["status"] }) => ({
  checkoutId: null,
  description: `Order ${index}`,
  id: `order-${index}`,
  invoiceNumber: null,
  placedAt: new Date(Date.UTC(2026, 10, 20 - index)),
  refunded: { amount: 0, currency: DEFAULT_CURRENCY.CODE },
  status,
  total: { amount: 249, currency: DEFAULT_CURRENCY.CODE },
})

const renderOrders = ({ orders, ui = <RecentOrders /> }: { readonly orders?: ReturnType<typeof orderOf>[]; readonly ui?: JSX.Element }) => {
  const queryClient = new QueryClient()
  if (orders) {
    queryClient.setQueryData(recentOrdersQuery.queryKey, { orders })
  }

  return renderWithRouter({
    queryClient,
    router: createTestRouter({ path: ROUTES.APP.INDEX }),
    ui: (
      <IntlProvider
        formats={I18N.FORMATS}
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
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
        orderOf({ index: 2, status: POLAR.ORDER_STATUS.REFUNDED }),
        orderOf({ index: 3 }),
        orderOf({ index: 4 }),
      ],
    })

    const items = screen.getAllByRole("listitem")

    const [newest, refunded] = items
    assert(newest, "The recent orders did not render")
    assert(refunded, "The recent orders did not render")

    expect(items).toHaveLength(ORDER.RECENT_LIMIT)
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
      `${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`,
    )
  })

  it("draws a row per order it will show, or the empty state", () => {
    const { container, unmount } = renderOrders({ ui: <RecentOrdersPending /> })

    expect(container.querySelectorAll(".divide-y > div")).toHaveLength(ORDER.RECENT_LIMIT)

    unmount()

    const empty = renderOrders({ orders: [], ui: <RecentOrdersPending /> })

    expect(empty.container.querySelectorAll(".divide-y > div")).toHaveLength(0)

    empty.unmount()

    const one = renderOrders({ orders: [orderOf({ index: 0 })], ui: <RecentOrdersPending /> })

    expect(one.container.querySelectorAll(".divide-y > div")).toHaveLength(1)
  })
})
