import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { polarProductsQuery } from "~/src/integrations/polar/polar.products"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Order } from "~/src/modules/order/order.types"
import { productSalesQuery } from "~/src/modules/order/use-cases/get-product-sales"

import { exportedLines } from "~/src/routes/__test__/fixtures/admin-grid"

import { downloadFile } from "~/src/lib/files/download"
import { controlTimers, passTime } from "~/src/lib/testing/lib/clock"
import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"
import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { renderPage } from "~/src/lib/testing/render/page"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { adminPolarProduct } from "~/src/presentation/components/custom/admin/products/__test__/fixtures/products"
import { AdminProductsPending } from "~/src/presentation/components/custom/admin/products/admin-products-pending"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import productsMessages from "~/messages/en-US/pages.admin.products.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("~/src/lib/files/download"), { spy: true })

const NO_BREAK_SPACE = "\u00A0"

const { headers, statusLabels } = productsMessages.table

const CORE = adminPolarProduct()

const PLAN = {
  ...adminPolarProduct({
    id: "prod_plan",
    licenseKeys: [{ activations: undefined, id: "benefit_plan" }],
    name: "Team plan",
    polarUrl: "https://sandbox.polar.sh/dashboard/saasyland/products/prod_plan",
    prices: [
      { amountType: POLAR.PRICE.TYPE.FIXED, id: "price_plan", money: { amount: 19, currency: DEFAULT_CURRENCY.CODE } },
      { amountType: POLAR.PRICE.TYPE.FIXED, id: "price_plan_euro", money: { amount: 17, currency: TESTING.CURRENCY.EURO } },
    ],
    recurrence: { count: 1, interval: POLAR.RECURRING_INTERVAL.MONTH },
    status: POLAR.PRODUCT.STATUS.PRIVATE,
    visibility: POLAR.PRODUCT.STATUS.PRIVATE,
  }),
  description: undefined,
}

const TIP = adminPolarProduct({
  description: "Pay what the course was worth to you",
  id: "prod_tip",
  licenseKeys: [],
  name: "Tip jar",
  polarUrl: "https://sandbox.polar.sh/dashboard/saasyland/products/prod_tip",
  prices: [{ amountType: POLAR.PRICE.TYPE.CUSTOM, id: "price_tip", money: { amount: 5, currency: DEFAULT_CURRENCY.CODE } }],
  status: POLAR.PRODUCT.STATUS.DRAFT,
  visibility: POLAR.PRODUCT.STATUS.DRAFT,
})

const SEATS = adminPolarProduct({
  id: "prod_seats",
  licenseKeys: [],
  name: "Seats",
  polarUrl: "https://sandbox.polar.sh/dashboard/saasyland/products/prod_seats",
  prices: [{ amountType: POLAR.PRICE.TYPE.SEAT_BASED, currency: DEFAULT_CURRENCY.CODE, id: "price_seats" }],
  recurrence: { count: 3, interval: POLAR.RECURRING_INTERVAL.MONTH },
  status: POLAR.PRODUCT.STATUS.ARCHIVED,
})

const RETIRED = adminPolarProduct({
  id: "prod_retired",
  licenseKeys: [],
  name: "Retired kit",
  polarUrl: "https://sandbox.polar.sh/dashboard/saasyland/products/prod_retired",
  prices: [],
  status: POLAR.PRODUCT.STATUS.ARCHIVED,
})

const PRODUCTS = [CORE, PLAN, TIP, SEATS, RETIRED]

const SALES: Order["productSales"][] = [
  { productId: CORE.id, revenue: [{ amount: 498, currency: DEFAULT_CURRENCY.CODE }], sales: 2 },
  {
    productId: SEATS.id,
    revenue: [
      { amount: 25_000, currency: TESTING.CURRENCY.YEN },
      { amount: 0, currency: DEFAULT_CURRENCY.CODE },
    ],
    sales: 2,
  },
  { productId: "prod_deleted", revenue: [{ amount: 99, currency: DEFAULT_CURRENCY.CODE }], sales: 1 },
]

const LISTED: Polar["catalogue"] = { outcome: READ_OUTCOME.READY, products: PRODUCTS }

const renderProducts = (catalogue: Polar["catalogue"] = LISTED) =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: ROUTES.ADMIN.PRODUCTS,

    seed: (queryClient) => {
      queryClient.setQueryData(polarProductsQuery.queryKey, catalogue)
      queryClient.setQueryData(productSalesQuery.queryKey, { products: SALES })
    },
  })

const rowOf = (name: string): HTMLElement => present(screen.getByText(name, { selector: "span" }).closest("tr"))

beforeEach(() => {
  vi.mocked(downloadFile).mockReturnValue()
})

describe("admin products", () => {
  it("lists each product of the Polar catalogue with its prices, licence key, status, sales and what buyers paid", async () => {
    await renderProducts()

    expect(screen.getByRole("heading", { name: productsMessages.title })).toBeVisible()
    expect(rowOf("Core")).toHaveTextContent(
      ["Core", "The starter with every module", "$249.00", "Up to 3 machines", statusLabels.public, "2", "$498.00", CORE.id].join(""),
    )
    expect(rowOf("Team plan")).toHaveTextContent(
      [
        "Team plan",
        "$19.00 per month",
        "€17.00 per month",
        productsMessages.table.unlimitedMachines,
        statusLabels.private,
        "0",
        "Nothing paid",
      ].join(""),
    )
    expect(rowOf("Tip jar")).toHaveTextContent(
      [
        "Tip jar",
        "Pay what the course was worth to you",
        "Pay what you want, from $5.00",
        productsMessages.table.noLicenseKey,
        statusLabels.draft,
        "0",
        productsMessages.table.noRevenue,
        TIP.id,
      ].join(""),
    )
    expect(rowOf("Seats")).toHaveTextContent(
      [
        "Seats",
        "The starter with every module",
        "Per seat (USD) every 3 months",
        productsMessages.table.noLicenseKey,
        statusLabels.archived,
        "2",
        "¥25,000$0.00",
        SEATS.id,
      ].join(""),
    )
    expect(rowOf("Retired kit")).toHaveTextContent(productsMessages.table.prices.none)
    expect(screen.queryByText("prod_deleted")).not.toBeInTheDocument()
  })

  it("names its columns in order, after the selection column", async () => {
    await renderProducts()

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toStrictEqual([
      "",
      headers.product,
      headers.prices,
      headers.licenseKeys,
      headers.status,
      headers.sales,
      headers.revenue,
      headers.polar,
      gridMessages.actions.header,
    ])
    expect(screen.getByRole("table", { name: productsMessages.title })).toBeVisible()
  })

  it("links each product to its page in the Polar dashboard, in a new tab", async () => {
    await renderProducts()

    const link = screen.getByRole("link", { name: `Open ${PLAN.name} in Polar` })

    expect(link).toHaveAttribute("href", PLAN.polarUrl)
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAttribute("rel", "noreferrer")
  })

  it("says when Polar did not send the products instead of showing an empty list", async () => {
    await renderProducts({ outcome: READ_OUTCOME.UNAVAILABLE, products: [] })

    expect(screen.getByRole("status")).toHaveTextContent(productsMessages.unavailable.title + productsMessages.unavailable.description)
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
  })

  it("says when the Polar organisation has no products yet", async () => {
    await renderProducts({ outcome: READ_OUTCOME.READY, products: [] })

    expect(screen.getByText(productsMessages.table.empty)).toBeVisible()
    expect(screen.getByText(productsMessages.table.emptyDescription)).toBeVisible()
  })

  it("narrows the list to the products whose name matches the search", async () => {
    const user = controlTimers()
    await renderProducts()

    await fill({ field: screen.getByRole("searchbox", { name: productsMessages.table.search }), text: "plan", user })
    await passTime(TABLE.TYPING_DELAY_MS)

    expect(screen.getAllByRole("row")).toHaveLength(2)
    expect(rowOf("Team plan")).toBeVisible()
  })
})

describe("admin products export", () => {
  it("exports the products with their prices, licence keys, status, sales, revenue and Polar page as the table names them", async () => {
    const { user } = await renderProducts()

    const lines = await exportedLines(user)

    expect(lines.slice(0, 5)).toStrictEqual([
      [headers.product, headers.prices, headers.licenseKeys, headers.status, headers.sales, headers.revenue, headers.polar].join(","),
      ["Core", "249.00 USD", `Up to 3${NO_BREAK_SPACE}machines`, statusLabels.public, "2", "498.00 USD", CORE.polarUrl].join(","),
      [
        "Team plan",
        "19.00 USD per month; 17.00 EUR per month",
        productsMessages.table.unlimitedMachines,
        statusLabels.private,
        "0",
        "",
        PLAN.polarUrl,
      ].join(","),
      ["Tip jar", '"Pay what you want, from 5.00 USD"', "", statusLabels.draft, "0", "", TIP.polarUrl].join(","),
      [
        "Seats",
        `Per seat (USD) every 3${NO_BREAK_SPACE}months`,
        "",
        statusLabels.archived,
        "2",
        "25000 JPY; 0.00 USD",
        SEATS.polarUrl,
      ].join(","),
    ])
  })
})

describe("admin products skeleton", () => {
  it("renders the skeleton of the products page", () => {
    const page = markupOf(<AdminProductsPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path: ROUTES.ADMIN.PRODUCTS, routeTree }), ui: <AdminPending /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })
})
