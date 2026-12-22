import { QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRouteWithContext, createRouter } from "@tanstack/react-router"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { busyMarkup, markupOf } from "~/src/platform/testing/lib/skeleton"

import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"
import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { LOCALE_REWRITE } from "~/src/integrations/use-intl/i18n.utils"

import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { POLAR_READ } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { getCustomersPageQuery } from "~/src/modules/order/use-cases/get-customers"
import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"
import { orderFiltersQuery } from "~/src/modules/order/use-cases/get-order-filters"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"
import { getOrdersPageQuery } from "~/src/modules/order/use-cases/get-orders"
import { userOrdersQuery } from "~/src/modules/order/use-cases/get-user-orders"

import { Route as OrderRoute } from "~/src/routes/admin.orders.$orderId"
import { Route as OrdersRoute } from "~/src/routes/admin.orders.index"
import { Route as CustomersRoute } from "~/src/routes/admin.users.customers"

import { downloadFile } from "~/src/lib/download"

import { adminUser } from "~/src/presentation/components/custom/admin/__test__/auth.fixtures"
import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixture-date"
import {
  adminMessages,
  adminQueryClient,
  renderAdminPage,
  renderAdminRoute,
} from "~/src/presentation/components/custom/admin/__test__/fixtures"
import {
  adminCustomerRow,
  adminNoDisputes,
  adminOrderDetail,
  adminOrderRow,
  adminPolarOrder,
} from "~/src/presentation/components/custom/admin/__test__/orders.fixtures"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminCustomersPending } from "~/src/presentation/components/custom/admin/payments/admin-customers-pending"
import { AdminOrderPending } from "~/src/presentation/components/custom/admin/payments/admin-order-pending"
import { AdminOrdersPending } from "~/src/presentation/components/custom/admin/payments/admin-orders-pending"
import { UserOrders } from "~/src/presentation/components/custom/admin/payments/user-orders"
import { AdminUsersPending } from "~/src/presentation/components/custom/admin/users/admin-users-pending"
import { clearStoredLayouts } from "~/src/presentation/components/custom/data-grid/__test__/fixtures/data-grid"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import countriesMessages from "~/messages/en-US/countries.json"
import customersMessages from "~/messages/en-US/pages.admin.customers.json"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json"
import licenseMessages from "~/messages/en-US/pages.admin.users.license.json"
import type { RouterContext } from "~/src/router"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("~/src/lib/download"), { spy: true })

const { detail } = ordersMessages
const polarLabels = detail.polar

afterEach(() => vi.restoreAllMocks())

const cellsOf = (row: HTMLElement): string[] =>
  within(row)
    .getAllByRole("cell")
    .map((cell) => matchedText(cell.textContent))

const bodyRows = (): HTMLElement[] => screen.getAllByRole("row", { hidden: true }).slice(1)

const cardOf = (title: string): HTMLElement => {
  const card = present(screen.getByRole("heading", { level: 2, name: title }).closest<HTMLElement>("[data-slot=card]"))

  return card
}

const valueIn = ({ term, title }: { readonly term: string; readonly title: string }): Element | null =>
  within(cardOf(title)).getByText(term, { exact: true, selector: "dt" }).nextElementSibling

const valueOf = (term: string): Element | null => valueIn({ term, title: detail.mirror.title })

const polarValue = (term: string): Element | null => valueIn({ term, title: polarLabels.title })

const renderOrders = (rows: readonly Order["listRow"][]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getOrdersPageQuery().queryKey, { rows: [...rows], total: rows.length })
  queryClient.setQueryData(getOrdersPageQuery({ pageSize: MAX_PAGE_SIZE }).queryKey, { rows: [...rows], total: rows.length })
  queryClient.setQueryData(orderFiltersQuery.queryKey, {
    countries: ["DE", "PL"],
    discounts: [
      { code: "LAUNCH", id: "dsc_launch", name: "Launch week" },
      { code: null, id: "dsc_partner", name: null },
    ],
    products: [{ id: "prod_agency", name: "Agency" }],
  })

  return renderAdminPage({ Page: OrdersRoute.options.component, queryClient })
}

const renderOrder = async ({
  order = adminOrderDetail(),
  polar,
}: {
  readonly order?: Order["detail"]["order"]
  readonly polar: Order["polarDetail"]["polar"]
}) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getOrderQuery({ orderId: order.id }).queryKey, {
    order,
    polarUrl: `https://sandbox.polar.sh/dashboard/saasyland/sales/${order.id}`,
  })
  queryClient.setQueryData(orderPolarQuery({ orderId: order.id }).queryKey, { disputes: adminNoDisputes, polar })
  const root = createRootRouteWithContext<RouterContext>()({ component: Outlet })
  Object.assign(OrderRoute.options, {
    getParentRoute: () => root,
    id: "/admin/orders/$orderId",
    loader: () => ({ locale: "en-US", pathname: `${ROUTES.ADMIN.ORDERS}/${order.id}`, title: order.description }),
    path: "/admin/orders/$orderId",
  })
  const router = createRouter({
    context: { queryClient },
    defaultPendingMinMs: 0,
    history: createMemoryHistory({ initialEntries: [`${ROUTES.ADMIN.ORDERS}/${order.id}`] }),
    rewrite: LOCALE_REWRITE,
    routeTree: root.addChildren([OrderRoute]),
  })
  render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())
}

const { filters: gridFilters, toolbar: gridToolbar } = gridMessages

const fixtureMoment = fixtureDate.toISOString()

const ORDER_HEADERS = ["", "placedAt", "customer", "product", "totalAmount", "discount", "country", "status"] as const

const headerOf = (id: (typeof ORDER_HEADERS)[number]): string => (id === "" ? "" : ordersMessages.table.headers[id])

describe("orders page", () => {
  beforeEach(() => {
    vi.mocked(downloadFile).mockReset().mockReturnValue()
  })

  afterEach(() => {
    clearStoredLayouts()
  })

  it("lists each order with its date, account, product, total, refund and status, and links it to its page", () => {
    renderOrders([
      adminOrderRow({ refunded: { amount: 50, currency: "USD" }, status: POLAR_ORDER_STATUS.PARTIALLY_REFUNDED }),
      adminOrderRow({
        billingCountry: undefined,
        customerId: "cus_guest",
        description: "Agency",
        discount: { amount: { amount: 71.92, currency: "EUR" }, code: "LAUNCH", id: "dsc_launch", name: "Launch week" },
        id: "ord_guest",
        total: { amount: 719.2, currency: "EUR" },
        user: null,
      }),
    ])

    expect(screen.getByRole("heading", { level: 1, name: ordersMessages.title })).toBeVisible()
    expect(screen.getByRole("table", { name: ordersMessages.title })).toBeVisible()
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toStrictEqual(ORDER_HEADERS.map((id) => headerOf(id)))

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
    const user = userEvent.setup()
    renderOrders([adminOrderRow({ id: "ord_refunded", refunded: { amount: 50, currency: "USD" } }), adminOrderRow()])

    await user.click(screen.getByRole("button", { name: gridToolbar.columns }))
    await user.click(screen.getByRole("menuitemcheckbox", { name: ordersMessages.table.headers.refundedAmount }))
    await user.keyboard("{Escape}")

    const index = screen
      .getAllByRole("columnheader", { hidden: true })
      .findIndex((cell) => cell.textContent === ordersMessages.table.headers.refundedAmount)

    expect(bodyRows().map((row) => within(row).getAllByRole("cell", { hidden: true })[index]?.textContent)).toStrictEqual([
      "$50.00",
      ordersMessages.table.noRefund,
    ])
  })
})

describe("orders page filters and export", () => {
  beforeEach(() => {
    vi.mocked(downloadFile).mockReset().mockReturnValue()
  })

  afterEach(() => {
    clearStoredLayouts()
  })

  it("filters by the customer, product, total, discount, billing country, status and the day the order was placed", async () => {
    const user = userEvent.setup()
    renderOrders([])

    expect(screen.getByRole("searchbox", { name: ordersMessages.filters.search })).toBeVisible()

    await user.click(screen.getByRole("button", { name: gridFilters.filter }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual([
      ordersMessages.table.headers.placedAt,
      ordersMessages.table.headers.customer,
      ordersMessages.table.headers.product,
      ordersMessages.table.headers.totalAmount,
      ordersMessages.table.headers.discount,
      ordersMessages.table.headers.country,
      ordersMessages.table.headers.status,
    ])

    await user.click(screen.getByRole("option", { name: ordersMessages.table.headers.discount }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual([
      ordersMessages.filters.discounts.any,
      ordersMessages.filters.discounts.none,
      "Launch week (LAUNCH)",
      "dsc_partner",
    ])

    await user.click(screen.getByRole("button", { name: gridFilters.back }))
    await user.click(screen.getByRole("option", { name: ordersMessages.table.headers.country }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual([countriesMessages.DE, countriesMessages.PL])

    await user.click(screen.getByRole("button", { name: gridFilters.back }))
    await user.click(screen.getByRole("option", { name: ordersMessages.table.headers.status }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual(Object.values(ordersMessages.status))

    await user.click(screen.getByRole("button", { name: gridFilters.back }))
    await user.click(screen.getByRole("option", { name: ordersMessages.table.headers.product }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual(["Agency"])
  })

  it("exports the orders with the customer, money, discount, country and status a spreadsheet can read", async () => {
    const user = userEvent.setup()
    renderOrders([
      adminOrderRow(),
      adminOrderRow({
        billingCountry: undefined,
        customerId: "cus_guest",
        discount: { amount: { amount: 71.92, currency: "EUR" }, code: null, id: "dsc_partner", name: null },
        id: "ord_guest",
        status: POLAR_ORDER_STATUS.REFUNDED,
        total: { amount: 3000, currency: "JPY" },
        user: null,
      }),
    ])

    await user.click(screen.getByRole("button", { name: gridToolbar.columns }))
    await user.click(screen.getByRole("menuitemcheckbox", { name: ordersMessages.table.headers.refundedAmount }))
    await user.keyboard("{Escape}")
    await waitFor(() => {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    })
    await user.click(screen.getByRole("button", { name: gridToolbar.export }))

    await waitFor(() => {
      expect(downloadFile).toHaveBeenCalledOnce()
    })

    const [exported] = present(vi.mocked(downloadFile).mock.lastCall)

    expect(exported.content.split("\r\n").slice(0, 3)).toStrictEqual([
      "\uFEFFPlaced,Customer,Product,Total,Refunded,Discount,Country,Status",
      `${fixtureMoment},Ada Lovelace <ada@example.com>,Complete,199.00 USD,0.00 USD,,DE,Paid`,
      `${fixtureMoment},cus_guest,Complete,3000 JPY,0.00 USD,dsc_partner,,Refunded`,
    ])
  })

  it("says that no orders exist yet while no filter is set", () => {
    renderOrders([])

    expect(screen.getByRole("status")).toHaveTextContent(ordersMessages.empty)
  })

  it("mirrors the page in its skeleton", () => {
    const page = markupOf(<AdminOrdersPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path: "/admin/orders", routeTree }), ui: <AdminPending /> })

    expect(busyMarkup(container)).toBe(page)
  })
})

describe("order page", () => {
  it("shows the saved copy, the account and Polar's live payment with its discount code, country and invoice", async () => {
    await renderOrder({ polar: adminPolarOrder() })

    expect(screen.getByRole("heading", { level: 1, name: "Complete" })).toBeVisible()
    expect(screen.getByRole("link", { name: detail.openInPolar })).toHaveAttribute(
      "href",
      "https://sandbox.polar.sh/dashboard/saasyland/sales/ord_complete",
    )
    expect(screen.getByRole("link", { name: detail.back })).toHaveAttribute("href", ROUTES.ADMIN.ORDERS)
    expect(valueOf(detail.mirror.fields.invoiceNumber)).toHaveTextContent("SAASY-0001")
    expect(valueOf(detail.mirror.fields.subscription)).toHaveTextContent(detail.none)
    expect(valueOf(detail.mirror.fields.customerId)).toHaveTextContent("cus_ada")
    expect(valueOf(detail.mirror.fields.discount)).toHaveTextContent("Launch week (LAUNCH)")
    expect(valueOf(detail.mirror.fields.discountAmount)).toHaveTextContent("$49.75")
    expect(valueOf(detail.mirror.fields.billingCountry)).toHaveTextContent(countriesMessages.DE)
    expect(screen.getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/admin/users/ada")
    expect(polarValue(polarLabels.amounts.subtotal)).toHaveTextContent("$248.75")
    expect(polarValue(polarLabels.amounts.discount)).toHaveTextContent("$49.75")
    expect(polarValue(polarLabels.amounts.refundedTax)).toHaveTextContent("$1.60")
    expect(polarValue(polarLabels.fields.discountName)).toHaveTextContent("Launch week (LAUNCH)")
    expect(polarValue(polarLabels.fields.billingCountry)).toHaveTextContent(countriesMessages.DE)
    expect(polarValue(polarLabels.fields.billingName)).toHaveTextContent("Ada GmbH")
    expect(screen.getByRole("heading", { level: 2, name: detail.disputes.title })).toBeVisible()
    expect(screen.getByText(detail.disputes.none)).toBeVisible()
    expect(screen.getByRole("link", { name: polarLabels.invoice })).toHaveAttribute(
      "href",
      "https://sandbox.polar.sh/invoices/ord_complete.pdf",
    )
  })

  it("names a discount without a code and says what Polar did not give", async () => {
    await renderOrder({
      order: adminOrderDetail({ billingCountry: undefined, discount: undefined, invoiceNumber: null, subscriptionId: "sub_monthly" }),
      polar: {
        ...adminPolarOrder(),
        billingCountry: undefined,
        billingName: null,
        customerEmail: undefined,
        customerName: "",
        discountCode: null,
        invoiceUrl: undefined,
      },
    })

    expect(valueOf(detail.mirror.fields.discount)).toHaveTextContent(detail.none)
    expect(valueOf(detail.mirror.fields.discountAmount)).toHaveTextContent(detail.none)
    expect(valueOf(detail.mirror.fields.billingCountry)).toHaveTextContent(detail.none)

    expect(polarValue(polarLabels.fields.discountName)).toHaveTextContent("Launch week")
    expect(polarValue(polarLabels.fields.billingCountry)).toHaveTextContent(detail.none)
    expect(polarValue(polarLabels.fields.billingName)).toHaveTextContent(detail.none)
    expect(polarValue(polarLabels.fields.customerEmail)).toHaveTextContent(detail.none)
    expect(polarValue(polarLabels.fields.customerName)).toHaveTextContent(detail.none)
    expect(valueOf(detail.mirror.fields.invoiceNumber)).toHaveTextContent(detail.none)
    expect(valueOf(detail.mirror.fields.subscription)).toHaveTextContent("sub_monthly")
    expect(screen.getByText(polarLabels.noInvoice)).toBeVisible()
  })

  it("says when the saved copy does not hold the discount and billing country yet", async () => {
    await renderOrder({
      order: adminOrderDetail({ billingCountry: undefined, discount: undefined, termsCopied: false }),
      polar: adminPolarOrder(),
    })

    for (const field of [detail.mirror.fields.discount, detail.mirror.fields.discountAmount, detail.mirror.fields.billingCountry]) {
      expect(valueOf(field)).toHaveTextContent(detail.mirror.notCopied)
    }
  })

  it("says no discount applied when the order had none", async () => {
    await renderOrder({ polar: { ...adminPolarOrder(), discountCode: undefined, discountName: undefined } })

    expect(polarValue(polarLabels.fields.discountName)).toHaveTextContent(detail.none)
  })

  it("says that Polar has no name for the customer", async () => {
    await renderOrder({ polar: adminPolarOrder({ customerName: null }) })

    expect(polarValue(polarLabels.fields.customerName)).toHaveTextContent(detail.none)
  })

  it("says no discount applied when Polar gives a code without a discount's name", async () => {
    await renderOrder({ polar: adminPolarOrder({ discountName: undefined }) })

    expect(polarValue(polarLabels.fields.discountName)).toHaveTextContent(detail.none)
    expect(polarValue(polarLabels.fields.discountName)).not.toHaveTextContent("LAUNCH")
  })

  it("keeps the saved copy and says so when Polar cannot be read, and says when no account matches", async () => {
    await renderOrder({ order: adminOrderDetail({ user: null }), polar: { read: POLAR_READ.UNAVAILABLE } })

    expect(screen.getByRole("status")).toHaveTextContent(polarLabels.unavailable.title)
    expect(screen.queryByText(polarLabels.amounts.subtotal)).toBeNull()
    expect(valueOf(detail.mirror.fields.total)).toHaveTextContent("$199.00")
    expect(screen.getByText(detail.account.none)).toBeVisible()
  })

  it("renders its skeleton while the order loads", () => {
    const { container } = render(<AdminOrderPending />)

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
  })
})

const renderCustomers = (rows: Order["customerRow"][]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getCustomersPageQuery().queryKey, { rows, total: rows.length })
  queryClient.setQueryData(getCustomersPageQuery({ pageSize: MAX_PAGE_SIZE }).queryKey, { rows, total: rows.length })
  renderAdminPage({ Page: CustomersRoute.options.component, queryClient })

  return userEvent.setup()
}

const showVerification = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await user.click(screen.getByRole("button", { name: gridToolbar.columns }))
  await user.click(screen.getByRole("menuitemcheckbox", { name: customersMessages.table.headers.emailVerified }))
  await user.keyboard("{Escape}")
}

describe("customers tab", () => {
  afterEach(() => {
    clearStoredLayouts()
  })

  const GUEST = adminCustomerRow({ customerId: "cus_guest", id: "cus_guest", orders: 1, revenue: [], user: null })

  const buyer = adminUser()

  const CUSTOMERS = [
    adminCustomerRow(),
    adminCustomerRow({
      customerId: "cus_unverified",
      id: "cus_unverified",
      user: { createdAt: buyer.createdAt, email: buyer.email, emailVerified: false, id: buyer.id, name: buyer.name },
    }),
    GUEST,
  ]

  it("lists each customer with their account, sign-up, orders, what they paid, their last order and their machines", () => {
    renderCustomers([adminCustomerRow(), GUEST])

    const { headers } = customersMessages.table

    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toStrictEqual([
      "",
      headers.customer,
      headers.signedUpAt,
      headers.orders,
      headers.revenue,
      headers.lastOrderAt,
      licenseMessages.activations.header,
    ])

    const [ada, guest] = bodyRows()

    expect(cellsOf(present(ada))).toStrictEqual([
      "",
      "Ada Lovelaceada@example.com",
      "Jan 1, 2025, 12:00 PM UTC",
      "2",
      "€519.20$199.00",
      "Jan 1, 2025, 12:00 PM UTC",
      "0 of 3 machines in use",
    ])
    expect(cellsOf(present(guest))).toStrictEqual([
      "",
      `${customersMessages.table.noAccount}cus_guest`,
      customersMessages.table.noAccount,
      "1",
      customersMessages.table.noRevenue,
      "Jan 1, 2025, 12:00 PM UTC",
      customersMessages.table.noAccount,
    ])
    expect(screen.getByRole("searchbox", { name: customersMessages.search })).toBeVisible()
  })

  it("shows whether each account verified its email once the admin shows the column", async () => {
    const user = renderCustomers(CUSTOMERS)

    await showVerification(user)
    const verifiedColumn = screen
      .getAllByRole("columnheader", { hidden: true })
      .findIndex((header) => header.textContent === customersMessages.table.headers.emailVerified)

    expect(bodyRows().map((cells) => cellsOf(cells)[verifiedColumn])).toStrictEqual([
      customersMessages.table.yes,
      customersMessages.table.no,
      customersMessages.table.noAccount,
    ])
  })

  it("exports the customers with their account, verification and what they paid in each currency", async () => {
    vi.mocked(downloadFile).mockReset().mockReturnValue()
    const user = renderCustomers(CUSTOMERS)
    await showVerification(user)

    await user.click(screen.getByRole("button", { name: gridToolbar.export }))

    await waitFor(() => {
      expect(downloadFile).toHaveBeenCalledOnce()
    })
    const [exported] = present(vi.mocked(downloadFile).mock.lastCall)
    const [header, verified, unverified, guest] = exported.content.replace("\uFEFF", "").split("\r\n")

    expect(header).toBe([...Object.values(customersMessages.table.headers), licenseMessages.activations.header].join(","))
    expect(verified).toBe("Ada Lovelace <ada@example.com>,2025-01-01T12:00:00.000Z,Yes,2,519.20 EUR; 199.00 USD,2025-01-01T12:00:00.000Z,")
    expect(unverified).toContain(",No,")
    expect(guest).toBe("cus_guest,,,1,,2025-01-01T12:00:00.000Z,")
  })

  it("mirrors the tab in the skeleton of user management", () => {
    const page = markupOf(<AdminCustomersPending />)
    const { container } = renderWithRouter({
      router: createTestRouter({ path: ROUTES.ADMIN.USERS.CUSTOMERS, routeTree }),
      ui: <AdminUsersPending />,
    })

    expect(container.innerHTML).toContain(page)
  })
})

describe("orders on a profile", () => {
  it("lists the account's orders with links and totals what it paid after refunds per currency", async () => {
    const queryClient = adminQueryClient()
    queryClient.setQueryData(userOrdersQuery({ userId: "ada" }).queryKey, {
      orders: [
        {
          description: "Agency",
          id: "ord_agency",
          placedAt: new Date("2025-01-01T12:00:00Z"),
          refunded: { amount: 0, currency: "EUR" },
          status: POLAR_ORDER_STATUS.PAID,
          total: { amount: 719.2, currency: "EUR" },
        },
      ],
      revenue: [{ amount: 719.2, currency: "EUR" }],
    })
    await renderAdminRoute({
      Page: UserOrders,
      path: `${ROUTES.ADMIN.USERS.INDEX}/$userId`,
      queryClient,
      url: `${ROUTES.ADMIN.USERS.INDEX}/ada`,
    })

    expect(screen.getByRole("heading", { level: 2, name: customersMessages.profile.title })).toBeVisible()
    expect(screen.getByRole("link", { name: /^Agency/u })).toHaveAttribute("href", "/admin/orders/ord_agency")
    expect(screen.getAllByText("€719.20")).toHaveLength(2)
  })

  it("says when the account has not ordered or paid", async () => {
    await renderAdminRoute({ Page: UserOrders, path: `${ROUTES.ADMIN.USERS.INDEX}/$userId`, url: `${ROUTES.ADMIN.USERS.INDEX}/ada` })

    expect(screen.getByText(customersMessages.profile.none)).toBeVisible()
    expect(screen.getByText(customersMessages.table.noRevenue)).toBeVisible()
  })
})
