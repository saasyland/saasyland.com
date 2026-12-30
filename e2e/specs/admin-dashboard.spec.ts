import type { Locator, Page, Response } from "@playwright/test"
import { getTableName } from "drizzle-orm"
import { setTimeout as delay } from "node:timers/promises"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

import { rangeLabel } from "~/src/lib/testing/lib/time-range-labels"

import { TEST_ADMIN, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { TEST_LICENSES, TEST_MACHINES_LICENSE, TEST_TIER_LICENSES } from "~/e2e/data/licenses"
import { TEST_REVENUE } from "~/e2e/data/payments"
import { PHONE_VIEWPORT, SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { ownAddress } from "~/e2e/fixtures/address"
import { licenceStatus, openLicenceCard, revokeLicence } from "~/e2e/fixtures/admin-licence"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { boxOf } from "~/e2e/fixtures/box"
import { signUpBuyer } from "~/e2e/fixtures/buyer"
import { detailOf } from "~/e2e/fixtures/cards"
import { CLIENT_SCRIPT, holdClientScripts } from "~/e2e/fixtures/client-scripts"
import { buyLicense } from "~/e2e/fixtures/license"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { pressShortcut } from "~/e2e/fixtures/shortcuts"
import { sidewaysOverflow } from "~/e2e/fixtures/sideways-overflow"
import { banUser, createUser } from "~/e2e/fixtures/users"
import { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage } from "~/e2e/pages/base-page"
import paletteMessages from "~/messages/en-US/components.custom.command-palette.json" with { type: "json" }
import pricingMessages from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }
import sidebarMessages from "~/messages/en-US/components.shadcn.sidebar.json" with { type: "json" }
import authDashboardMessages from "~/messages/en-US/dashboard.auth.json" with { type: "json" }
import coursesDashboardMessages from "~/messages/en-US/dashboard.courses.json" with { type: "json" }
import licenseDashboardMessages from "~/messages/en-US/dashboard.license.json" with { type: "json" }
import newsletterDashboardMessages from "~/messages/en-US/dashboard.newsletter.json" with { type: "json" }
import paymentsDashboardMessages from "~/messages/en-US/dashboard.payments.json" with { type: "json" }
import notFoundMessages from "~/messages/en-US/errors.not-found.json" with { type: "json" }
import navigationPaymentsMessages from "~/messages/en-US/navigation.payments.json" with { type: "json" }
import navigationProductsMessages from "~/messages/en-US/navigation.products.json" with { type: "json" }
import pagesAdminDashboardMessages from "~/messages/en-US/pages.admin.dashboard.json" with { type: "json" }
import pagesAdminSidebarMessages from "~/messages/en-US/pages.admin.sidebar.json" with { type: "json" }
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json" with { type: "json" }
import adminLicenseMessages from "~/messages/en-US/pages.admin.users.license.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const REMOVED_SCREENS = [
  "/admin/landing-page",
  "/admin/payments",
  "/admin/pricing-models",
  "/admin/products/create",
  "/admin/users/roles",
] as const

const REMOVED_LABELS = /pricing models|payments|landing page|roles/iu

const SCRIPT_LATENCY_MS = 400

const REACT_FIBER_KEY_PREFIX = "__reactFiber$"

const { revenue } = paymentsDashboardMessages
const { licenses } = licenseDashboardMessages

const SEEDED_LICENSES = [...TEST_LICENSES, ...TEST_TIER_LICENSES, TEST_MACHINES_LICENSE]

const STATUSES_PURCHASES_ADD_TO = [LICENSE.STATUS.ACTIVE, LICENSE.STATUS.REFUNDED] as const

const panel = ({ page, title }: { readonly page: Page; readonly title: string }): Locator =>
  page.locator("[data-slot=card], section").filter({ has: page.getByRole("heading", { level: 2, name: title }) })

const CHART_LOCALES = [I18N.SUPPORTED_LOCALE.PL_PL, I18N.SUPPORTED_LOCALE.DE_DE, I18N.SUPPORTED_LOCALE.JA_JP] as const

const AXIS_TICKS = ".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value"

const clippedTicks = (chart: Locator): Promise<string[]> =>
  chart.evaluate((element, axisTicks) => {
    const surface = element.querySelector("svg.recharts-surface")
    if (surface) {
      const { left } = surface.getBoundingClientRect()

      return [...element.querySelectorAll(axisTicks)]
        .filter((tick) => tick.getBoundingClientRect().left < left - 0.5)
        .map((tick) => tick.textContent)
    }

    return ["no chart"]
  }, AXIS_TICKS)

const expectDescriptionsUnderActions = async (page: Page): Promise<void> => {
  const headers = page
    .locator("[data-slot=card-header]")
    .filter({ has: page.locator("[data-slot=card-action]") })
    .filter({ has: page.locator("[data-slot=card-description]") })
  await expect(headers).not.toHaveCount(0)
  for (const header of await headers.all()) {
    const action = await boxOf(header.locator("[data-slot=card-action]"))
    const description = await boxOf(header.locator("[data-slot=card-description]"))
    const title = await header.innerText()
    expect(description.y, title).toBeGreaterThanOrEqual(action.y + action.height - 1)
    expect(description.x + description.width, title).toBeGreaterThanOrEqual(action.x + action.width - 1)
  }
}

const statOf = ({ label, page }: { readonly label: string; readonly page: Page }): Locator =>
  page.getByRole("link", { exact: true, name: label }).locator("xpath=ancestor::dt/following-sibling::dd")

const seeded = ({ status, tier }: { readonly status: License["select"]["status"]; readonly tier: License["select"]["tier"] }): number =>
  SEEDED_LICENSES.filter((license) => license.tier === tier && license.status === status).length

const countIn = async (cell: Locator): Promise<number> => {
  const text = await cell.innerText()

  return Number(text.replaceAll(/\D/gu, ""))
}

const failedAnswer = ({ page, path }: { readonly page: Page; readonly path: string }): Promise<Response> =>
  page.waitForResponse((response) => response.url().includes(path) && TESTING.FAILED_TABLE_HEADER in response.headers())

test("the dashboard totals the seeded orders per currency, refunds subtracted, and keeps the period it follows after a reload", async ({
  page,
}) => {
  await signInAsAdmin(page)

  const revenuePanel = panel({ page, title: revenue.title })

  await test.step("the last 30 days show the net revenue, orders and refunds of each currency", async () => {
    await expect(page.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_30_DAYS) })).toBeChecked()
    await revenuePanel.getByRole("tab", { exact: true, name: TESTING.CURRENCY.POUND }).click()
    await expect(detailOf({ card: revenuePanel, label: revenue.net })).toHaveText(TEST_REVENUE.last30Days.net)
    await expect(detailOf({ card: revenuePanel, label: revenue.orders })).toHaveText(TEST_REVENUE.last30Days.orders)
    await expect(detailOf({ card: revenuePanel, label: revenue.refunded })).toHaveText(TEST_REVENUE.last30Days.refunded)
    await expect(statOf({ label: paymentsDashboardMessages.paidOrders, page })).toContainText("30 days")
    await revenuePanel.getByRole("tab", { exact: true, name: TESTING.CURRENCY.EURO }).click()
    await expect(detailOf({ card: revenuePanel, label: revenue.net })).toHaveText(TEST_REVENUE.last30DaysEuro.net)
    await expect(detailOf({ card: revenuePanel, label: revenue.orders })).toHaveText(TEST_REVENUE.last30DaysEuro.orders)
  })

  await test.step("change the period to 90 days", async () => {
    await page.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_90_DAYS) }).click()
    await expect(page).toHaveURL(new RegExp(`\\?period=${TIME_SERIES.RANGE.LAST_90_DAYS}$`, "u"))
    await expect(statOf({ label: paymentsDashboardMessages.paidOrders, page })).toContainText("90 days")
    await revenuePanel.getByRole("tab", { exact: true, name: TESTING.CURRENCY.EURO }).click()
    await expect(detailOf({ card: revenuePanel, label: revenue.net })).toHaveText(TEST_REVENUE.last90DaysEuro.net)
    await expect(detailOf({ card: revenuePanel, label: revenue.orders })).toHaveText(TEST_REVENUE.last90DaysEuro.orders)
    await expect(revenuePanel.getByRole("table", { name: revenue.series })).toBeAttached()
  })

  await test.step("the period stays after a reload", async () => {
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await new BasePage(page).waitForAppReady()
    await expect(page.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_90_DAYS) })).toBeChecked()
    await expect(statOf({ label: paymentsDashboardMessages.paidOrders, page })).toContainText("90 days")
    await expect(panel({ page, title: revenue.title }).getByRole("tab", { exact: true, name: TESTING.CURRENCY.EURO })).toBeVisible()
  })

  await test.step("the new accounts and the course progress show beside the revenue", async () => {
    const signups = panel({ page, title: authDashboardMessages.signups.title })
    await expect(signups.getByText(/^\d[\d,]*\snew users?$/u)).toBeVisible()
    await expect(
      panel({ page, title: coursesDashboardMessages.progress.title }).getByRole("list", { name: coursesDashboardMessages.progress.title }),
    ).toBeVisible()
  })
})

test("a change of period keeps the dashboard on screen and waits for no script", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.INDEX)
  const paidOrders = statOf({ label: paymentsDashboardMessages.paidOrders, page })
  await expect(paidOrders).toContainText("30 days")
  await expect(panel({ page, title: revenue.title }).locator("svg.recharts-surface")).toBeVisible()
  const release = await holdClientScripts(page)

  await page.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_90_DAYS) }).click()
  await expect(paidOrders).toContainText("90 days")
  release()
})

test("a press on a dashboard panel right after a full load hydrates the console takes effect, however late the scripts arrive", async ({
  page,
}) => {
  await signInAsAdmin(page)
  await page.route(CLIENT_SCRIPT, async (route) => {
    await delay(SCRIPT_LATENCY_MS)
    await route.continue()
  })

  await page.goto(ROUTES.ADMIN.INDEX, { waitUntil: "commit" })
  await page.waitForFunction(
    (prefix) => {
      const sidebar = document.querySelector("[data-slot=sidebar]")

      return Object.keys(sidebar ?? {}).some((key) => key.startsWith(prefix))
    },
    REACT_FIBER_KEY_PREFIX,
    { polling: "raf" },
  )

  await page.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_90_DAYS) }).click()
  await expect(panel({ page, title: revenue.title }).getByRole("tab", { exact: true, name: TESTING.CURRENCY.EURO })).toBeVisible()
})

// Why at least, not exactly: /docs/conventions/testing#robust-tests
test("the dashboard counts each tier's licences by status, the licence the admin revokes among the revoked ones and every count at least the seeded one", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  await signInAsAdmin(page)
  for (const tier of LICENSE.TIERS) {
    const { userId } = await signUpBuyer(origin)
    await buyLicense({ purchase: { tier, userId }, request })
    const card = await openLicenceCard({ appPage, page, userId })
    await revokeLicence({ card, page })
    await expect(licenceStatus({ card, page })).toHaveText(adminLicenseMessages.status.revoked)
  }

  await appPage.open(ROUTES.ADMIN.INDEX)
  const tiers = panel({ page, title: licenses.title }).getByRole("list", { name: licenses.title })
  for (const tier of LICENSE.TIERS) {
    const { name } = pricingMessages.tiers[tier]
    const item = tiers.getByRole("listitem").filter({ hasText: name })
    const countOf = (status: License["select"]["status"]): Locator => item.getByRole("definition").nth(LICENSE.STATUSES.indexOf(status))

    await expect(item.getByRole("term")).toHaveText(LICENSE.STATUSES.map((status) => licenses.status[status]))
    expect(await countIn(countOf(LICENSE.STATUS.REVOKED)), `${name} ${LICENSE.STATUS.REVOKED}`).toBeGreaterThanOrEqual(
      seeded({ status: LICENSE.STATUS.REVOKED, tier }) + 1,
    )
    for (const status of STATUSES_PURCHASES_ADD_TO) {
      expect(await countIn(countOf(status)), `${name} ${status}`).toBeGreaterThanOrEqual(seeded({ status, tier }))
    }
  }
})

test("the dashboard counts the new accounts of the period and links the newest to their profiles", async ({ page }) => {
  await signInAsAdmin(page)

  await expect(statOf({ label: authDashboardMessages.signups.title, page })).toHaveText(/^\d[\d,]*/u)
  const newest = panel({ page, title: pagesAdminDashboardMessages.users.title })
  const profiles = newest.getByRole("list").getByRole("link")
  await expect(profiles).not.toHaveCount(0)
  for (const profile of await profiles.all()) {
    await expect(profile).toHaveAttribute("href", /^\/admin\/users\/[^/]+$/u)
  }

  await expect(newest.getByRole("link", { name: `View all: ${pagesAdminDashboardMessages.users.title}` })).toHaveAttribute(
    "href",
    ROUTES.ADMIN.USERS.ALL,
  )
})

test("the dashboard's recent activity lists a ban the admin just made, with the account and the admin, and leads to the audit log", async ({
  appPage,
  origin,
  page,
}) => {
  const name = "Recently Banned"
  await signInAsAdmin(page)
  const { id } = await createUser({ name, origin, request: page.request })
  await banUser({ origin, request: page.request, userId: id })

  await appPage.open(ROUTES.ADMIN.INDEX)

  const activity = panel({ page, title: pagesAdminDashboardMessages.activity.title })
  const profile = page.locator(`a[href="${ROUTES.ADMIN.USERS.INDEX}/${id}"]`)
  const entry = activity
    .getByRole("listitem")
    .filter({ has: profile })
    .filter({ has: page.getByText(auditLogMessages.actions.ban, { exact: true }) })
  await expect(entry).toBeVisible()
  await expect(entry).toContainText(`by ${TEST_ADMIN.name}`)
  await expect(entry.locator(profile)).toHaveAccessibleName(name)
  await expect(activity.getByRole("link", { name: `View all: ${pagesAdminDashboardMessages.activity.title}` })).toHaveAttribute(
    "href",
    ROUTES.ADMIN.USERS.AUDIT_LOG,
  )
})

test("the figures of the period sit in one row and line up however their labels and changes wrap", async ({ page }) => {
  await signInAsAdmin(page)

  const figures = page.locator("dl").first().locator(":scope > div > dd > span:first-child")
  await expect(figures.nth(1)).toBeVisible()
  await expect
    .poll(() => figures.evaluateAll((elements) => new Set(elements.map((element) => Math.round(element.getBoundingClientRect().top))).size))
    .toBe(1)
})

test("a dashboard figure whose source fails says it is unavailable, and the other figures and the panels still show, on a load and a change of period", async ({
  appPage,
  page,
}) => {
  const { id } = await builtServerFunction("getNewSubscribers")
  const failing = statOf({ label: newsletterDashboardMessages.newSubscribers, page })
  const working = [
    paymentsDashboardMessages.netRevenue,
    paymentsDashboardMessages.paidOrders,
    authDashboardMessages.signups.title,
    coursesDashboardMessages.newLearners,
  ]
  await signInAsAdmin(page)
  await page.setExtraHTTPHeaders({
    [TESTING.FAILING_TABLE_HEADER]: getTableName(newsletterSubscriber),
    [HTTP.HEADER.IP_ADDRESS]: ownAddress(),
  })

  await test.step("after a load only the failing figure is unavailable", async () => {
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    for (const label of working) {
      await expect(statOf({ label, page })).toContainText("30 days")
    }

    const activity = panel({ page, title: pagesAdminDashboardMessages.activity.title })
    await expect(
      activity
        .getByRole("listitem")
        .or(activity.getByText(auditLogMessages.empty, { exact: true }))
        .first(),
    ).toBeVisible()
    await expect(panel({ page, title: pagesAdminDashboardMessages.users.title }).getByRole("list").getByRole("link")).not.toHaveCount(0)
    await failing.waitFor()
    await expect(failing).toHaveText(pagesAdminDashboardMessages.unavailable.stat)
    await expect(page.getByText(pagesAdminDashboardMessages.unavailable.panel)).toHaveCount(0)
  })

  await test.step("after a change of period only the failing figure is unavailable", async () => {
    const periodFailed = failedAnswer({ page, path: `${SERVER_FUNCTION_PATH}${id}` })
    await page.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_90_DAYS) }).click()
    await expect(page).toHaveURL(new RegExp(`\\?period=${TIME_SERIES.RANGE.LAST_90_DAYS}$`, "u"))
    for (const label of working) {
      await expect(statOf({ label, page })).toContainText("90 days")
    }

    await periodFailed
    await failing.waitFor()
    await expect(failing).toHaveText(pagesAdminDashboardMessages.unavailable.stat)
  })
})

test.describe("on a 360 px phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: SMALL_PHONE_VIEWPORT })

  test("the dashboard stacks its figures, charts and panels inside the window without scrolling sideways", async ({ page }) => {
    await signInAsAdmin(page)
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await new BasePage(page).waitForAppReady()

    await expect(panel({ page, title: revenue.title })).toBeVisible()
    expect(await sidewaysOverflow(page)).toStrictEqual([])
    const width = page.viewportSize()?.width ?? SMALL_PHONE_VIEWPORT.width
    const cards = await page.locator("[data-slot=card]").filter({ visible: true }).all()
    expect(cards.length).toBeGreaterThan(0)
    for (const card of cards) {
      const box = await boxOf(card)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
    }

    await expectDescriptionsUnderActions(page)
  })

  for (const locale of CHART_LOCALES) {
    test(`the revenue chart's axis fits the ticks of every currency in ${locale}`, async ({ page }) => {
      await signInAsAdmin(page)
      await new BasePage(page).open(localizePathname({ locale, pathname: ROUTES.ADMIN.INDEX }))

      const revenuePanel = page.locator("[data-slot=card]").filter({ has: page.getByRole("tablist") })
      const tabs = revenuePanel.getByRole("tab")
      await expect(tabs.first()).toBeVisible()
      for (const tab of await tabs.all()) {
        await tab.click()
        await expect(tab).toHaveAttribute("aria-selected", "true")
        await expect(revenuePanel.locator(AXIS_TICKS)).not.toHaveCount(0)
        await expect.poll(() => clippedTicks(revenuePanel), await tab.innerText()).toStrictEqual([])
      }
    })
  }
})

test("the admin menu and the command palette list only working screens", async ({ page }) => {
  await signInAsAdmin(page)

  const sidebar = page.getByRole("navigation", { name: pagesAdminSidebarMessages.navigationLabel })
  const sections = await sidebar.getByRole("link").allTextContents()
  expect(sections.length).toBeGreaterThan(0)
  expect(sections.filter((section) => REMOVED_LABELS.test(section))).toStrictEqual([])

  await pressShortcut({ keys: "ControlOrMeta+k", page })
  const pages = page.getByRole("dialog", { name: paletteMessages.admin.title }).getByRole("group", { name: paletteMessages.groups.pages })
  await expect(pages.getByRole("menuitem")).toHaveCount(sections.length)
  for (const [index, section] of sections.entries()) {
    await expect(pages.getByRole("menuitem").nth(index)).toHaveAccessibleName(new RegExp(`^${section}`, "u"))
  }
})

test("the admin menu files orders under Sales and keeps the products and discount codes under Catalog, on a desktop and a phone", async ({
  page,
}, testInfo) => {
  const { groups } = pagesAdminSidebarMessages
  await page.setViewportSize({ height: 800, width: 1280 })
  await signInAsAdmin(page)

  const sidebar = page.getByRole("navigation", { name: pagesAdminSidebarMessages.navigationLabel })
  await expect(sidebar.getByRole("group", { exact: true, name: groups.catalog }).getByRole("link")).toHaveText([
    navigationProductsMessages.admin.products,
    navigationProductsMessages.admin.discounts,
  ])
  const sales = sidebar.getByRole("group", { exact: true, name: groups.sales })
  await expect(sales.getByRole("link")).toHaveText([navigationPaymentsMessages.admin.orders])
  await sales.getByRole("link", { exact: true, name: navigationPaymentsMessages.admin.orders }).click()
  await expect(page).toHaveURL(/\/admin\/orders$/u)
  await expect(sales.getByRole("link", { exact: true, name: navigationPaymentsMessages.admin.orders })).toHaveAttribute(
    "aria-current",
    "page",
  )
  await page.screenshot({ animations: "disabled", path: testInfo.outputPath("admin-sidebar-1280.png") })

  await page.setViewportSize(PHONE_VIEWPORT)
  await page.getByRole("button", { exact: true, name: sidebarMessages.toggle }).click()
  const sheet = page.getByRole("dialog", { exact: true, name: sidebarMessages.title })
  await expect(sheet).toBeInViewport({ ratio: 1 })
  await expect(sheet.getByRole("group", { exact: true, name: groups.sales }).getByRole("link")).toHaveText([
    navigationPaymentsMessages.admin.orders,
  ])
  await page.screenshot({ animations: "disabled", path: testInfo.outputPath("admin-sidebar-390.png") })
})

for (const path of REMOVED_SCREENS) {
  test(`${path} is gone and answers 404 to an admin`, async ({ page }) => {
    await signInAsAdmin(page)

    const response = await new BasePage(page).open(path)

    expect(response?.status()).toBe(HTTP.STATUS.NOT_FOUND)
    await expect(page.getByRole("heading", { level: 1, name: notFoundMessages.title })).toBeVisible()
  })
}

test("a customer is sent to the workspace and never sees the dashboard's figures", async ({ page }) => {
  await new AuthPage(page).signIn(TEST_CUSTOMER.email)
  await expect(page).toHaveURL(/\/app\/?$/u)

  await new BasePage(page).open(ROUTES.ADMIN.INDEX)

  await expect(page).toHaveURL(/\/app\/?$/u)
  await expect(page.getByRole("heading", { name: revenue.title })).toHaveCount(0)
  await expect(page.getByText(TEST_REVENUE.last30Days.net)).toHaveCount(0)
})
