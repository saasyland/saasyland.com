import { screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Order } from "~/src/modules/order/order.types"
import { orderFiltersQuery } from "~/src/modules/order/use-cases/get-order-filters"
import { getOrdersPageQuery } from "~/src/modules/order/use-cases/get-orders"

import { bodyRows, cellsOf, exportedLines, showColumn } from "~/src/routes/__test__/fixtures/admin-grid"

import { downloadFile } from "~/src/lib/files/download"
import { present } from "~/src/lib/testing/lib/present"
import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { renderPage } from "~/src/lib/testing/render/page"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { adminOrderRow } from "~/src/presentation/components/custom/admin/payments/__test__/fixtures/orders"
import { AdminOrdersPending } from "~/src/presentation/components/custom/admin/payments/admin-orders-pending"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import countriesMessages from "~/messages/en-US/countries.json"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("~/src/lib/files/download"), { spy: true })

const gridFilters = gridMessages.filters
const { headers } = ordersMessages.table
const FIXTURE_MOMENT = fixtureDate.toISOString()

const ORDER_HEADERS = [
  "",
  headers.placedAt,
  headers.customer,
  headers.product,
  headers.totalAmount,
  headers.discount,
  headers.country,
  headers.status,
]

const renderOrders = (rows: Order["listRow"][]) =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN, timezone: I18N.DEFAULT_TIMEZONE },
    path: ROUTES.ADMIN.ORDERS.INDEX,

    seed: (queryClient) => {
      queryClient.setQueryData(getOrdersPageQuery().queryKey, { rows, total: rows.length })
      queryClient.setQueryData(getOrdersPageQuery({ pageSize: PAGINATION.PAGE_SIZE.MAX }).queryKey, { rows, total: rows.length })
      queryClient.setQueryData(orderFiltersQuery.queryKey, {
        countries: ["DE", "PL"],
        discounts: [
          { code: "LAUNCH", id: "dsc_launch", name: "Launch week" },
          { code: null, id: "dsc_partner", name: null },
        ],
        products: [{ id: "prod_agency", name: "Agency" }],
      })
    },
  })

beforeEach(() => {
  vi.mocked(downloadFile).mockReturnValue()
})

describe("orders page", () => {
  it("lists each order with its date, account, product, total, refund and status, and links it to its page", async () => {
    await renderOrders([
      adminOrderRow({ refunded: { amount: 50, currency: DEFAULT_CURRENCY.CODE }, status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED }),
      adminOrderRow({
        billingCountry: undefined,
        customerId: "cus_guest",
        description: "Agency",
        discount: { amount: { amount: 71.92, currency: TESTING.CURRENCY.EURO }, code: "LAUNCH", id: "dsc_launch", name: "Launch week" },
        id: "ord_guest",
        total: { amount: 719.2, currency: TESTING.CURRENCY.EURO },
        user: null,
      }),
    ])

    expect(screen.getByRole("heading", { level: 1, name: ordersMessages.title })).toBeVisible()
    expect(screen.getByRole("table", { name: ordersMessages.title })).toBeVisible()
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toStrictEqual(ORDER_HEADERS)

    const [partly, guest] = bodyRows()

    expect(cellsOf(present(partly))).toStrictEqual([
      "",
      "Jan 1, 2025, 12:00 PM UTCord_complete",
      "Ada Lovelaceada@example.com",
      "Complete",
      "$199.00$50.00 refunded",
      ordersMessages.table.noDiscount,
      countriesMessages.DE,
      ordersMessages.status.partially_refunded,
    ])
    expect(within(present(partly)).getByRole("link", { name: /ord_complete/u })).toHaveAttribute("href", "/admin/orders/ord_complete")
    expect(within(present(partly)).getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/admin/users/ada")
    expect(cellsOf(present(guest))).toStrictEqual([
      "",
      "Jan 1, 2025, 12:00 PM UTCord_guest",
      `${ordersMessages.customer.noAccount}cus_guest`,
      "Agency",
      "€719.20",
      "Launch week (LAUNCH)€71.92",
      ordersMessages.table.noCountry,
      ordersMessages.status.paid,
    ])
  })

  it("shows the refunded amount in its own column when the admin turns it on", async () => {
    const { user } = await renderOrders([
      adminOrderRow({ id: "ord_refunded", refunded: { amount: 50, currency: DEFAULT_CURRENCY.CODE } }),
      adminOrderRow(),
    ])

    await showColumn({ name: headers.refundedAmount, user })

    const index = screen.getAllByRole("columnheader", { hidden: true }).findIndex((cell) => cell.textContent === headers.refundedAmount)

    expect(bodyRows().map((row) => cellsOf(row)[index])).toStrictEqual(["$50.00", ordersMessages.table.noRefund])
  })
})

describe("orders page filters and export", () => {
  it("filters by the customer, product, total, discount, billing country, status and the day the order was placed", async () => {
    const { user } = await renderOrders([])

    expect(screen.getByRole("searchbox", { name: ordersMessages.filters.search })).toBeVisible()

    await user.click(screen.getByRole("button", { name: gridFilters.filter }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual([
      headers.placedAt,
      headers.customer,
      headers.product,
      headers.totalAmount,
      headers.discount,
      headers.country,
      headers.status,
    ])

    await user.click(screen.getByRole("option", { name: headers.discount }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual([
      ordersMessages.filters.discounts.any,
      ordersMessages.filters.discounts.none,
      "Launch week (LAUNCH)",
      "dsc_partner",
    ])

    await user.click(screen.getByRole("button", { name: gridFilters.back }))
    await user.click(screen.getByRole("option", { name: headers.country }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual([countriesMessages.DE, countriesMessages.PL])

    await user.click(screen.getByRole("button", { name: gridFilters.back }))
    await user.click(screen.getByRole("option", { name: headers.status }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual(Object.values(ordersMessages.status))

    await user.click(screen.getByRole("button", { name: gridFilters.back }))
    await user.click(screen.getByRole("option", { name: headers.product }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual(["Agency"])
  })

  it("exports the orders with the customer, money, discount, country and status a spreadsheet can read", async () => {
    const { user } = await renderOrders([
      adminOrderRow(),
      adminOrderRow({
        billingCountry: undefined,
        customerId: "cus_guest",
        discount: { amount: { amount: 71.92, currency: TESTING.CURRENCY.EURO }, code: null, id: "dsc_partner", name: null },
        id: "ord_guest",
        status: POLAR.ORDER_STATUS.REFUNDED,
        total: { amount: 3000, currency: TESTING.CURRENCY.YEN },
        user: null,
      }),
    ])

    await showColumn({ name: headers.refundedAmount, user })

    await expect(exportedLines(user)).resolves.toStrictEqual([
      "Placed,Customer,Product,Total,Refunded,Discount,Country,Status",
      `${FIXTURE_MOMENT},Ada Lovelace <ada@example.com>,Complete,199.00 USD,0.00 USD,,DE,Paid`,
      `${FIXTURE_MOMENT},cus_guest,Complete,3000 JPY,0.00 USD,dsc_partner,,Refunded`,
    ])
  })

  it("says that no orders exist yet while no filter is set", async () => {
    await renderOrders([])

    expect(screen.getByRole("status")).toHaveTextContent(ordersMessages.empty)
  })

  it("mirrors the page in its skeleton", () => {
    const page = markupOf(<AdminOrdersPending />)
    const { container } = renderWithRouter({
      router: createTestRouter({ path: ROUTES.ADMIN.ORDERS.INDEX, routeTree }),
      ui: <AdminPending />,
    })

    expect(busyMarkup(container)).toBe(page)
  })
})
