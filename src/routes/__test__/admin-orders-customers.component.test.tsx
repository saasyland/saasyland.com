import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import type { Order } from "~/src/modules/order/order.types"
import { getCustomersPageQuery } from "~/src/modules/order/use-cases/get-customers"

import { bodyRows, cellsOf, exportedLines, showColumn } from "~/src/routes/__test__/fixtures/admin-grid"

import { downloadFile } from "~/src/lib/files/download"
import { present } from "~/src/lib/testing/lib/present"
import { markupOf } from "~/src/lib/testing/lib/skeleton"
import { renderPage } from "~/src/lib/testing/render/page"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { seedAdminQueries } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { adminUser } from "~/src/presentation/components/custom/admin/__test__/fixtures/auth"
import { adminCustomerRow } from "~/src/presentation/components/custom/admin/payments/__test__/fixtures/orders"
import { AdminCustomersPending } from "~/src/presentation/components/custom/admin/payments/admin-customers-pending"
import { AdminUsersPending } from "~/src/presentation/components/custom/admin/users/admin-users-pending"

import customersMessages from "~/messages/en-US/pages.admin.customers.json"
import licenseMessages from "~/messages/en-US/pages.admin.users.license.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("~/src/lib/files/download"), { spy: true })

const { headers } = customersMessages.table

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

const renderCustomers = (rows: Order["customerRow"][]) =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN, timezone: I18N.DEFAULT_TIMEZONE },
    path: ROUTES.ADMIN.USERS.CUSTOMERS,

    seed: (queryClient) => {
      seedAdminQueries(queryClient)
      queryClient.setQueryData(getCustomersPageQuery().queryKey, { rows, total: rows.length })
      queryClient.setQueryData(getCustomersPageQuery({ pageSize: PAGINATION.PAGE_SIZE.MAX }).queryKey, { rows, total: rows.length })
    },
  })

beforeEach(() => {
  vi.mocked(downloadFile).mockReturnValue()
})

describe("customers tab", () => {
  it("lists each customer with their account, sign-up, orders, what they paid, their last order and their machines", async () => {
    await renderCustomers([adminCustomerRow(), GUEST])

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
    const { user } = await renderCustomers(CUSTOMERS)

    await showColumn({ name: headers.emailVerified, user })

    expect(bodyRows().map((cells) => cellsOf(cells)[3])).toStrictEqual([
      customersMessages.table.yes,
      customersMessages.table.no,
      customersMessages.table.noAccount,
    ])
  })

  it("exports the customers with their account, verification and what they paid in each currency", async () => {
    const { user } = await renderCustomers(CUSTOMERS)
    await showColumn({ name: headers.emailVerified, user })

    const [header, verified, unverified, guest] = await exportedLines(user)

    expect(header).toBe([...Object.values(headers), licenseMessages.activations.header].join(","))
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
