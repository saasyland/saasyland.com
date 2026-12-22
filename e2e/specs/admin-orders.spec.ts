import type { Locator, Page } from "@playwright/test"
import { readFile } from "node:fs/promises"

import { presetLabel } from "~/src/platform/testing/lib/time-range-labels"

import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"

import { TIME_RANGE } from "~/src/modules/_core/constants/time-series"

import {
  TEST_BUYER_ORDERS,
  TEST_BUYER_SHOWN,
  TEST_ORDER_BILLING,
  TEST_ORDER_BUYER,
  TEST_ORDER_DISPUTE,
  TEST_ORDER_OTHER_COUNTRY,
  TEST_ORDER_PRODUCTS,
  TEST_REVENUE_ORDERS,
} from "~/e2e/data/payments"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { cardTitled } from "~/e2e/fixtures/cards"
import { filterDialog, gridOf, removeFilter } from "~/e2e/fixtures/data-grid"
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import navigationMessages from "~/messages/en-US/navigation.payments.json" with { type: "json" }
import customersMessages from "~/messages/en-US/pages.admin.customers.json" with { type: "json" }
import ordersMessages from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }
import licenseMessages from "~/messages/en-US/pages.admin.users.license.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const [paidOrder, refundedOrder, otherCountryOrder] = TEST_BUYER_ORDERS
const [revenueOrder] = TEST_REVENUE_ORDERS
const { detail } = ordersMessages
const { headers } = ordersMessages.table

const rowsOf = (page: Page): Locator => page.getByRole("table", { name: ordersMessages.title }).locator("tbody tr")

const searchForBuyer = async (page: Page): Promise<void> => {
  await page.getByRole("searchbox", { name: ordersMessages.filters.search }).fill(TEST_ORDER_BUYER.email)
  await expect(rowsOf(page)).toHaveCount(TEST_BUYER_ORDERS.length)
}

const openFilter = async ({ column, page }: { readonly column: string; readonly page: Page }): Promise<Locator> => {
  await page.getByRole("button", { name: new RegExp(`^${gridMessages.filters.filter}`, "u") }).click()
  const dialog = filterDialog(page)
  await dialog.getByRole("option", { name: new RegExp(`^${column}`, "u") }).click()

  return dialog
}

const closeFilter = async (page: Page): Promise<void> => {
  await page.keyboard.press("Escape")
  await expect(filterDialog(page)).toHaveCount(0)
}

const chooseFilter = async ({
  column,
  option,
  page,
}: {
  readonly column: string
  readonly option: string
  readonly page: Page
}): Promise<void> => {
  const dialog = await openFilter({ column, page })
  await dialog.getByRole("option", { exact: true, name: option }).click()
  await closeFilter(page)
}

const valueIn = ({ card, term }: { readonly card: Locator; readonly term: string }): Locator =>
  card
    .locator("dt")
    .filter({ hasText: new RegExp(`^${term}$`, "u") })
    .locator("xpath=following-sibling::dd")

const valueOf = ({ page, term }: { readonly page: Page; readonly term: string }): Locator =>
  valueIn({ card: cardTitled({ page, title: detail.mirror.title }), term })

const polarValueOf = ({ page, term }: { readonly page: Page; readonly term: string }): Locator =>
  valueIn({ card: cardTitled({ page, title: detail.polar.title }), term })

test("the admin finds the buyer's orders by search, status and product, and opens one with Polar's live payment", async ({ page }) => {
  await signInAsAdmin(page)
  await page.getByRole("main").getByRole("link", { exact: true, name: navigationMessages.dashboard.orders }).click()
  await expect(page).toHaveURL(ROUTES.ADMIN.ORDERS)
  await expect(page.getByRole("heading", { level: 1, name: ordersMessages.title })).toBeVisible()

  const rows = rowsOf(page)
  await searchForBuyer(page)
  for (const order of TEST_BUYER_ORDERS) {
    await expect(rows.filter({ hasText: order.id })).toContainText(ordersMessages.status[order.status])
  }

  await chooseFilter({ column: headers.status, option: ordersMessages.status[POLAR_ORDER_STATUS.REFUNDED], page })
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText("ord_test-buyer-refunded")
  await removeFilter({ column: headers.status, grid: gridOf({ label: ordersMessages.title, page }) })

  await chooseFilter({ column: headers.product, option: TEST_ORDER_PRODUCTS.STARTER.name, page })
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(TEST_BUYER_SHOWN.paidOrderTotal)

  await rows.getByRole("link", { name: new RegExp(paidOrder.id, "u") }).click()
  await expect(page).toHaveURL(`${ROUTES.ADMIN.ORDERS}/${paidOrder.id}`)
  await expect(page.getByRole("heading", { level: 1, name: TEST_ORDER_PRODUCTS.STARTER.name })).toBeVisible()
  await expect(polarValueOf({ page, term: detail.polar.fields.discountName })).toHaveText(TEST_BUYER_SHOWN.discount)
  await expect(polarValueOf({ page, term: detail.polar.fields.billingCountry })).toHaveText(TEST_ORDER_BILLING.countryName)
  await expect(polarValueOf({ page, term: detail.polar.fields.billingName })).toHaveText(TEST_ORDER_BILLING.name)
  await expect(valueOf({ page, term: detail.mirror.fields.discount })).toHaveText(TEST_BUYER_SHOWN.discount)
  await expect(valueOf({ page, term: detail.mirror.fields.discountAmount })).toHaveText(TEST_BUYER_SHOWN.discountAmount)
  await expect(valueOf({ page, term: detail.mirror.fields.billingCountry })).toHaveText(TEST_ORDER_BILLING.countryName)
  await expect(page.getByRole("link", { name: detail.polar.invoice })).toHaveAttribute("href", new RegExp(paidOrder.id, "u"))

  await page.getByRole("link", { exact: true, name: TEST_ORDER_BUYER.name }).click()
  await expect(page).toHaveURL(`${ROUTES.ADMIN.USERS.INDEX}/${TEST_ORDER_BUYER.id}`)
  await expect(page.getByRole("main").getByRole("heading", { exact: true, level: 2, name: customersMessages.profile.title })).toBeVisible()
  await expect(page.getByText(licenseMessages.none)).toBeVisible()
  for (const amount of TEST_BUYER_SHOWN.revenue) {
    await expect(page.getByRole("main").getByText(amount, { exact: true }).first()).toBeVisible()
  }
})

test("the admin reads the payment dispute Polar records on an order, and that an order without one has none", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await page.goto(`${ROUTES.ADMIN.ORDERS}/${TEST_ORDER_DISPUTE.orderId}`)
  await appPage.waitForAppReady()

  const disputes = cardTitled({ page, title: detail.disputes.title })
  await expect(disputes.getByText(detail.disputes.status[TEST_ORDER_DISPUTE.status], { exact: true })).toBeVisible()
  await expect(valueIn({ card: disputes, term: detail.disputes.fields.amount })).toHaveText(TEST_BUYER_SHOWN.paidOrderTotal)
  await expect(valueIn({ card: disputes, term: detail.disputes.fields.reason })).toHaveText(TEST_ORDER_DISPUTE.reason.replaceAll("_", " "))
  await expect(valueIn({ card: disputes, term: detail.disputes.fields.evidenceDueBy })).toHaveText(detail.none)
  await expect(disputes.getByText(detail.disputes.licence)).toBeVisible()

  await page.goto(`${ROUTES.ADMIN.ORDERS}/${refundedOrder.id}`)
  await appPage.waitForAppReady()
  await expect(cardTitled({ page, title: detail.disputes.title }).getByText(detail.disputes.none)).toBeVisible()
})

test("the admin filters the buyer's orders by discount and billing country, and sees both in the list", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await page.goto(ROUTES.ADMIN.ORDERS)
  await appPage.waitForAppReady()

  const rows = rowsOf(page)
  await searchForBuyer(page)
  await expect(rows.filter({ hasText: paidOrder.id })).toContainText(TEST_BUYER_SHOWN.discount)
  await expect(rows.filter({ hasText: refundedOrder.id })).toContainText(ordersMessages.table.noDiscount)

  const discounts = await openFilter({ column: headers.discount, page })
  await discounts.getByRole("option", { exact: true, name: ordersMessages.filters.discounts.any }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(paidOrder.id)
  await discounts.getByRole("option", { exact: true, name: ordersMessages.filters.discounts.none }).click()
  await expect(rows).toHaveCount(TEST_BUYER_ORDERS.length - 1)
  await expect(rows.filter({ hasText: paidOrder.id })).toHaveCount(0)
  await discounts.getByRole("option", { exact: true, name: TEST_BUYER_SHOWN.discount }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(paidOrder.id)
  await closeFilter(page)
  await removeFilter({ column: headers.discount, grid: gridOf({ label: ordersMessages.title, page }) })

  const countries = await openFilter({ column: headers.country, page })
  await countries.getByRole("option", { exact: true, name: TEST_ORDER_OTHER_COUNTRY.countryName }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(otherCountryOrder.id)
  await expect(rows).toContainText(TEST_ORDER_OTHER_COUNTRY.countryName)
  await countries.getByRole("option", { exact: true, name: TEST_ORDER_OTHER_COUNTRY.countryName }).click()
  await countries.getByRole("option", { exact: true, name: TEST_ORDER_BILLING.countryName }).click()
  await expect(rows).toHaveCount(TEST_BUYER_ORDERS.length - 1)
  await closeFilter(page)

  await page.getByRole("searchbox", { name: ordersMessages.filters.search }).fill("no-such-order")
  await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()
})

test("the admin narrows the buyer's orders by total and day and sorts them by total on the server", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await page.goto(ROUTES.ADMIN.ORDERS)
  await appPage.waitForAppReady()

  const rows = rowsOf(page)
  await searchForBuyer(page)

  const totals = await openFilter({ column: headers.totalAmount, page })
  await totals.getByRole("textbox", { name: gridMessages.filters.range.min }).fill("100")
  await totals.getByRole("textbox", { name: gridMessages.filters.range.max }).fill("200")
  await totals.getByRole("textbox", { name: gridMessages.filters.range.max }).press("Tab")
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(paidOrder.id)
  await closeFilter(page)
  await removeFilter({ column: headers.totalAmount, grid: gridOf({ label: ordersMessages.title, page }) })

  const filter = await openFilter({ column: headers.placedAt, page })
  await filter.getByRole("button", { name: presetLabel(TIME_RANGE.LAST_30_DAYS) }).click()
  await expect(rows).toHaveCount(TEST_BUYER_ORDERS.length - 1)
  await expect(rows.filter({ hasText: otherCountryOrder.id })).toHaveCount(0)
  await closeFilter(page)
  await page.getByRole("button", { name: gridMessages.filters.clearAll }).click()
  await expect(rows).toHaveCount(TEST_BUYER_ORDERS.length)

  await page.getByRole("button", { exact: true, name: headers.totalAmount }).click()
  await expect(page.getByRole("columnheader", { name: new RegExp(`^${headers.totalAmount}`, "u") })).toHaveAttribute(
    "aria-sort",
    "descending",
  )
  await expect(rows.first()).toContainText(otherCountryOrder.id)
  await expect(rows.last()).toContainText(paidOrder.id)
})

test("the admin hides, shows, pins and moves columns, keeps the layout after a reload and resets it", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await page.goto(ROUTES.ADMIN.ORDERS)
  await appPage.waitForAppReady()

  const headerNames = page.getByRole("table", { name: ordersMessages.title }).getByRole("columnheader")
  const defaults = [
    "",
    headers.placedAt,
    headers.customer,
    headers.product,
    headers.totalAmount,
    headers.discount,
    headers.country,
    headers.status,
  ]
  await expect(headerNames).toHaveText(defaults)

  await page.getByRole("button", { name: gridMessages.toolbar.columns }).click()
  await page.getByRole("menuitemcheckbox", { name: headers.discount }).click()
  await page.getByRole("menuitemcheckbox", { name: headers.refundedAmount }).click()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu")).toHaveCount(0)

  await page.getByRole("button", { name: `${headers.status} column options` }).click()
  await page.getByRole("menuitem", { name: gridMessages.column.moveStart }).click()
  await expect(page.getByRole("menu")).toHaveCount(0)
  await page.getByRole("button", { name: `${headers.customer} column options` }).click()
  await page.getByRole("menuitem", { name: gridMessages.column.pinStart }).click()

  const arranged = [
    "",
    headers.placedAt,
    headers.customer,
    headers.product,
    headers.totalAmount,
    headers.refundedAmount,
    headers.status,
    headers.country,
  ]
  await expect(headerNames).toHaveText(arranged)
  await page.reload()
  await appPage.waitForAppReady()
  await expect(headerNames).toHaveText(arranged)
  await expect(page.getByRole("columnheader", { name: new RegExp(`^${headers.customer}`, "u") })).toHaveCSS("position", "sticky")

  await page.getByRole("button", { name: gridMessages.toolbar.reset }).click()
  await expect(headerNames).toHaveText(defaults)
  await expect(page.getByRole("button", { name: gridMessages.toolbar.reset })).toBeDisabled()
})

test("the admin exports the orders the search finds to a CSV with the visible columns", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await page.goto(ROUTES.ADMIN.ORDERS)
  await appPage.waitForAppReady()
  await searchForBuyer(page)

  const downloading = page.waitForEvent("download")
  await page.getByRole("button", { name: gridMessages.toolbar.export }).click()
  const download = await downloading
  const source = await readFile(await download.path(), "utf8")
  const lines = source
    .replace(/^\uFEFF/u, "")
    .trim()
    .split("\r\n")

  expect(download.suggestedFilename()).toMatch(/^orders-\d{4}-\d{2}-\d{2}\.csv$/u)
  const [headerRow, firstOrder] = lines

  expect(headerRow).toBe(
    [headers.placedAt, headers.customer, headers.product, headers.totalAmount, headers.discount, headers.country, headers.status].join(","),
  )
  expect(lines).toHaveLength(TEST_BUYER_ORDERS.length + 1)
  expect(firstOrder).toContain(
    `${TEST_ORDER_BUYER.name} <${TEST_ORDER_BUYER.email}>,${TEST_ORDER_PRODUCTS.STARTER.name},149.00 USD,${TEST_BUYER_SHOWN.discount},${TEST_ORDER_BILLING.country},${ordersMessages.status.paid}`,
  )
})

test("the admin filters, hides a column, resizes one and selects a row from the keyboard", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await page.goto(ROUTES.ADMIN.ORDERS)
  await appPage.waitForAppReady()
  await searchForBuyer(page)
  const rows = rowsOf(page)

  await page.getByRole("button", { name: gridMessages.filters.filter }).focus()
  await page.keyboard.press("Enter")
  await expect(filterDialog(page).getByRole("option").first()).toBeFocused()
  await page.keyboard.type(headers.status)
  await page.keyboard.press("Enter")
  await expect(
    filterDialog(page).getByRole("heading", { name: gridMessages.filters.title.replace("{column}", headers.status) }),
  ).toBeVisible()
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("Space")
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(paidOrder.id)
  await page.keyboard.press("Escape")
  await expect(page.getByRole("group", { name: headers.status })).toBeVisible()

  await page.getByRole("button", { name: `${headers.discount} column options` }).focus()
  await page.keyboard.press("Enter")
  await page.keyboard.type(gridMessages.column.hide)
  await page.keyboard.press("Enter")
  await expect(page.getByRole("columnheader", { name: new RegExp(`^${headers.discount}`, "u") })).toHaveCount(0)

  const resizer = page.getByRole("slider", { name: gridMessages.column.resize.replace("{column}", headers.customer) })
  const width = Number(await resizer.inputValue())
  await resizer.focus()
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("ArrowRight")
  await expect(resizer).toHaveValue(String(width + 32))

  await rows.first().getByRole("checkbox").focus()
  await page.keyboard.press("Space")
  const selection = page.getByRole("region", { name: gridMessages.selection.region })
  await expect(selection).toContainText("1 row selected")
  await selection.getByRole("button", { name: gridMessages.selection.clear }).focus()
  await page.keyboard.press("Enter")
  await expect(selection).toHaveCount(0)
})

test("an order Polar does not answer for shows the saved copy and says Polar could not be reached", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await page.goto(`${ROUTES.ADMIN.ORDERS}/${revenueOrder.id}`)
  await appPage.waitForAppReady()

  await expect(page.getByRole("status").filter({ hasText: detail.polar.unavailable.title })).toBeVisible()
  await expect(valueOf({ page, term: detail.mirror.fields.total })).toHaveText("£129.00")
  await expect(page.getByText(detail.account.none)).toBeVisible()
})

const customerTable = (page: Page): Locator => page.getByRole("table", { name: customersMessages.metadata.title })

const customerRows = (page: Page): Locator => customerTable(page).locator("tbody tr")

test("the admin filters the customers by order count and verification, sorts them and keeps the layout after a reload", async ({
  appPage,
  page,
}) => {
  await signInAsAdmin(page)
  await page.goto(ROUTES.ADMIN.USERS.CUSTOMERS)
  await appPage.waitForAppReady()
  const rows = customerRows(page)
  const customerHeaders = customersMessages.table.headers

  const orders = await openFilter({ column: customerHeaders.orders, page })
  await orders.getByRole("textbox", { name: gridMessages.filters.range.min }).fill(String(TEST_BUYER_ORDERS.length))
  await orders.getByRole("textbox", { name: gridMessages.filters.range.min }).press("Tab")
  await expect
    .poll(async () => {
      const orderCounts = await rows.locator("td:nth-child(4)").allTextContents()

      return orderCounts.every((count) => Number(count) >= TEST_BUYER_ORDERS.length)
    })
    .toBe(true)
  await expect(rows.filter({ hasText: TEST_ORDER_BUYER.email })).toHaveCount(1)
  await closeFilter(page)

  await chooseFilter({ column: customerHeaders.emailVerified, option: customersMessages.table.yes, page })
  await expect(customerTable(page)).toHaveAttribute("aria-busy", "false")
  await expect(rows.filter({ hasText: TEST_ORDER_BUYER.email })).toHaveCount(1)
  await page.getByRole("button", { name: gridMessages.filters.clearAll }).click()

  await page.getByRole("button", { exact: true, name: customerHeaders.orders }).click()
  await expect(page.getByRole("columnheader", { name: new RegExp(`^${customerHeaders.orders}`, "u") })).toHaveAttribute(
    "aria-sort",
    "descending",
  )
  await expect(customerTable(page)).toHaveAttribute("aria-busy", "false")
  const printed = await rows.locator("td:nth-child(4)").allTextContents()
  const counts = printed.map(Number)
  expect(counts).toStrictEqual(counts.toSorted((first, second) => second - first))

  await page.getByRole("button", { name: gridMessages.toolbar.columns }).click()
  await page.getByRole("menuitemcheckbox", { name: customerHeaders.emailVerified }).click()
  await page.getByRole("menuitemcheckbox", { name: customerHeaders.signedUpAt }).click()
  await page.keyboard.press("Escape")
  const headerNames = customerTable(page).getByRole("columnheader")
  const arranged = [
    "",
    customerHeaders.customer,
    customerHeaders.emailVerified,
    customerHeaders.orders,
    customerHeaders.revenue,
    customerHeaders.lastOrderAt,
    licenseMessages.activations.header,
  ]
  await expect(headerNames).toHaveText(arranged)
  await page.reload()
  await appPage.waitForAppReady()
  await expect(headerNames).toHaveText(arranged)
  await page.getByRole("button", { name: gridMessages.toolbar.reset }).click()
})

test("the customers tab lists the buyer with their orders and what they paid after refunds, and opens their profile", async ({ page }) => {
  await signInAsAdmin(page)
  await page.getByRole("main").getByRole("link", { exact: true, name: navigationMessages.dashboard.customers }).click()
  await expect(page).toHaveURL(ROUTES.ADMIN.USERS.CUSTOMERS)

  await page.getByRole("searchbox", { name: customersMessages.search }).fill(TEST_ORDER_BUYER.email)
  const row = customerRows(page)
  await expect(row).toHaveCount(1)
  await expect(row.getByRole("cell").nth(3)).toHaveText(String(TEST_BUYER_ORDERS.length))
  await expect(row.getByRole("cell").nth(4)).toHaveText(TEST_BUYER_SHOWN.revenue.join(""))

  await row.getByRole("link", { exact: true, name: TEST_ORDER_BUYER.name }).click()
  await expect(page).toHaveURL(`${ROUTES.ADMIN.USERS.INDEX}/${TEST_ORDER_BUYER.id}`)
  await expect(page.getByRole("main").getByRole("link", { name: new RegExp(`^${TEST_ORDER_PRODUCTS.STARTER.name}`, "u") })).toHaveAttribute(
    "href",
    `${ROUTES.ADMIN.ORDERS}/${paidOrder.id}`,
  )
})

test("the admin ticks two statuses and sees each one as a chip and in the results while the filter stays open", async ({
  appPage,
  page,
}) => {
  await signInAsAdmin(page)
  await page.goto(ROUTES.ADMIN.ORDERS)
  await appPage.waitForAppReady()
  await searchForBuyer(page)
  const rows = rowsOf(page)
  const chips = page.getByRole("group", { includeHidden: true, name: gridMessages.filters.active })

  const statuses = await openFilter({ column: headers.status, page })
  const paid = statuses.getByRole("option", { exact: true, name: ordersMessages.status[POLAR_ORDER_STATUS.PAID] })
  await paid.hover()
  await expect(paid).toHaveAttribute("data-hovered", "true")
  await paid.click()
  await expect(chips).toBeVisible()
  await expect(chips).toContainText(ordersMessages.status[POLAR_ORDER_STATUS.PAID])
  await expect(rows.filter({ hasText: refundedOrder.id })).toHaveCount(0)

  await statuses.getByRole("option", { exact: true, name: ordersMessages.status[POLAR_ORDER_STATUS.REFUNDED] }).click()
  await expect(chips).toContainText(
    `${ordersMessages.status[POLAR_ORDER_STATUS.PAID]} or ${ordersMessages.status[POLAR_ORDER_STATUS.REFUNDED]}`,
  )
  await expect(rows.filter({ hasText: refundedOrder.id })).toHaveCount(1)
  await expect(filterDialog(page)).toBeVisible()
  await closeFilter(page)
})
