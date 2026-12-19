import { setTimeout as delay } from "node:timers/promises"

import type { Locator, Page, Response } from "@playwright/test"
import { getTableName } from "drizzle-orm"
import * as zod from "zod"

import { LOCAL_SERVER_ORIGIN } from "~/src/platform/local-server"
import { BUILD_FILES_PATH_PREFIX } from "~/src/platform/static-files"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { HTTP_STATUS, IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { FAILED_TABLE_HEADER, FAILING_TABLE_HEADER } from "~/src/platform/testing/failing-tables"

import { TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { ROUTES } from "~/src/routes"
import {
  LICENSE_STATUS,
  LICENSE_STATUSES,
  LICENSE_TIERS,
  type LicenseStatus,
  type LicenseTier,
} from "~/src/modules/license/license.constants"
import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_LICENSES, TEST_MACHINES_LICENSE, TEST_TIER_LICENSES } from "~/e2e/data/licenses"
import { TEST_REVENUE } from "~/e2e/data/payments"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { expect, test } from "~/e2e/fixtures/auth"
import { licenceStatus, openLicenceCard, revokeLicence } from "~/e2e/fixtures/admin-licence"
import { signUpBuyer } from "~/e2e/fixtures/buyer"
import { buyLicense } from "~/e2e/fixtures/license"
import { sidewaysOverflow } from "~/e2e/fixtures/sideways-overflow"
import { AuthPage } from "~/e2e/pages"
import { rangeLabel } from "~/src/platform/testing/lib/time-range-labels"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage } from "~/e2e/pages/base-page"
import pricingMessages from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }
import authDashboardMessages from "~/messages/en-US/dashboard.auth.json" with { type: "json" }
import paletteMessages from "~/messages/en-US/components.custom.command-palette.json" with { type: "json" }
import coursesDashboardMessages from "~/messages/en-US/dashboard.courses.json" with { type: "json" }
import licenseDashboardMessages from "~/messages/en-US/dashboard.license.json" with { type: "json" }
import newsletterDashboardMessages from "~/messages/en-US/dashboard.newsletter.json" with { type: "json" }
import paymentsDashboardMessages from "~/messages/en-US/dashboard.payments.json" with { type: "json" }
import notFoundMessages from "~/messages/en-US/errors.not-found.json" with { type: "json" }
import pagesAdminDashboardMessages from "~/messages/en-US/pages.admin.dashboard.json" with { type: "json" }
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json" with { type: "json" }
import adminLicenseMessages from "~/messages/en-US/pages.admin.users.license.json" with { type: "json" }
import pagesAdminSidebarMessages from "~/messages/en-US/pages.admin.sidebar.json" with { type: "json" }
import navigationPaymentsMessages from "~/messages/en-US/navigation.payments.json" with { type: "json" }
import navigationProductsMessages from "~/messages/en-US/navigation.products.json" with { type: "json" }
import sidebarMessages from "~/messages/en-US/components.shadcn.sidebar.json" with { type: "json" }
import { ownAddress } from "~/e2e/fixtures/address"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"

const [admin, customer] = TEST_ACCOUNTS

const REMOVED_SCREENS = [
  "/admin/landing-page",
  "/admin/payments",
  "/admin/pricing-models",
  "/admin/products/create",
  "/admin/users/roles",
] as const

const REMOVED_LABELS = /pricing models|payments|landing page|roles/iu

const CLIENT_SCRIPT = new RegExp(String.raw`${BUILD_FILES_PATH_PREFIX}[\w.-]+\.js$`, "u")

const SCRIPT_LATENCY_MS = 400

const REACT_FIBER_KEY_PREFIX = "__reactFiber$"

const revenue = paymentsDashboardMessages.revenue
const licenses = licenseDashboardMessages.licenses

const createdUserSchema = zod.object({ user: zod.object({ id: zod.string() }) })

const SEEDED_LICENSES = [...TEST_LICENSES, ...TEST_TIER_LICENSES, TEST_MACHINES_LICENSE]

const STATUSES_PURCHASES_ADD_TO = [LICENSE_STATUS.ACTIVE, LICENSE_STATUS.REFUNDED] as const

const panel = ({ page, title }: { readonly page: Page; readonly title: string }): Locator =>
  page.locator("[data-slot=card], section").filter({ has: page.getByRole("heading", { level: 2, name: title }) })

const CHART_LOCALES = ["pl-PL", "de-DE", "ja-JP"] as const

const clippedTicks = async (chart: Locator): Promise<string[]> =>
  chart.evaluate((element) => {
    const surface = element.querySelector("svg.recharts-surface")
    if (surface === null) {
      return ["no chart"]
    }
    const { left } = surface.getBoundingClientRect()
    return [...element.querySelectorAll(".recharts-yAxis .recharts-cartesian-axis-tick-value")]
      .filter((tick) => tick.getBoundingClientRect().left < left - 0.5)
      .map((tick) => tick.textContent)
  })

const descriptionsBesideActions = async (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-slot=card-header]:has([data-slot=card-action]):has([data-slot=card-description])")].flatMap(
      (header) => {
        const action = header.querySelector("[data-slot=card-action]")?.getBoundingClientRect()
        const description = header.querySelector("[data-slot=card-description]")?.getBoundingClientRect()
        if (action === undefined || description === undefined || (description.top >= action.bottom - 1 && description.right >= action.right - 1)) {
          return []
        }
        return [header.textContent.slice(0, 40)]
      },
    ),
  )

const figure = ({ name, scope }: { readonly name: string; readonly scope: Locator }): Locator => scope.getByText(name, { exact: true }).locator("xpath=following-sibling::dd")

const statOf = ({ label, page }: { readonly label: string; readonly page: Page }): Locator =>
  page.getByRole("link", { exact: true, name: label }).locator("xpath=ancestor::dt/following-sibling::dd")

const seeded = ({ status, tier }: { readonly status: LicenseStatus; readonly tier: LicenseTier }): number =>
  SEEDED_LICENSES.filter((license) => license.tier === tier && license.status === status).length

const countIn = async (cell: Locator): Promise<number> => Number((await cell.innerText()).replaceAll(/\D/gu, ""))

const failedAnswer = ({ page, path }: { readonly page: Page; readonly path: string }): Promise<Response> =>
  page.waitForResponse((response) => response.url().includes(path) && FAILED_TABLE_HEADER in response.headers())

const signInAsAdmin = async (page: Page): Promise<void> => {
  await new AuthPage(page).signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await new BasePage(page).waitForAppReady()
}

test("the dashboard totals the seeded orders per currency, refunds subtracted, and keeps the period it follows after a reload", async ({ page }) => {
  await signInAsAdmin(page)

  const revenuePanel = panel({ page, title: revenue.title })
  await expect(page.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_30_DAYS) })).toBeChecked()
  await revenuePanel.getByRole("tab", { exact: true, name: "GBP" }).click()
  await expect(figure({ scope: revenuePanel, name: revenue.net })).toHaveText(TEST_REVENUE.last30Days.net)
  await expect(figure({ scope: revenuePanel, name: revenue.orders })).toHaveText(TEST_REVENUE.last30Days.orders)
  await expect(figure({ scope: revenuePanel, name: revenue.refunded })).toHaveText(TEST_REVENUE.last30Days.refunded)
  await expect(statOf({ page, label: paymentsDashboardMessages.paidOrders })).toContainText("30 days")
  await revenuePanel.getByRole("tab", { exact: true, name: "EUR" }).click()
  await expect(figure({ scope: revenuePanel, name: revenue.net })).toHaveText(TEST_REVENUE.last30DaysEuro.net)
  await expect(figure({ scope: revenuePanel, name: revenue.orders })).toHaveText(TEST_REVENUE.last30DaysEuro.orders)

  await page.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_90_DAYS) }).click()
  await expect(page).toHaveURL(new RegExp(`\\?period=${TIME_RANGE.LAST_90_DAYS}$`, "u"))
  await expect(statOf({ page, label: paymentsDashboardMessages.paidOrders })).toContainText("90 days")
  await revenuePanel.getByRole("tab", { exact: true, name: "EUR" }).click()
  await expect(figure({ scope: revenuePanel, name: revenue.net })).toHaveText(TEST_REVENUE.last90DaysEuro.net)
  await expect(figure({ scope: revenuePanel, name: revenue.orders })).toHaveText(TEST_REVENUE.last90DaysEuro.orders)
  await expect(revenuePanel.getByRole("table", { name: revenue.series })).toBeAttached()

  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await new BasePage(page).waitForAppReady()
  await expect(page.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_90_DAYS) })).toBeChecked()
  await expect(statOf({ page, label: paymentsDashboardMessages.paidOrders })).toContainText("90 days")
  await expect(panel({ page, title: revenue.title }).getByRole("tab", { exact: true, name: "EUR" })).toBeVisible()

  const signups = panel({ page, title: authDashboardMessages.signups.title })
  await expect(signups.getByText(/^\d[\d,]*\snew users?$/u)).toBeVisible()
  await expect(panel({ page, title: coursesDashboardMessages.progress.title }).getByRole("list", { name: coursesDashboardMessages.progress.title })).toBeVisible()
  await expect(page.getByText("Revenue Overview")).toHaveCount(0)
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

      return sidebar !== null && Object.keys(sidebar).some((key) => key.startsWith(prefix))
    },
    REACT_FIBER_KEY_PREFIX,
    { polling: "raf" },
  )

  await page.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_90_DAYS) }).click()
  await expect(panel({ page, title: revenue.title }).getByRole("tab", { exact: true, name: "EUR" })).toBeVisible()
})

// Why at least, not exactly: /docs/conventions/testing#robust-tests
test("the dashboard counts each tier's licences by status, the licence the admin revokes among the revoked ones and every count at least the seeded one", async ({
  appPage,
  baseURL,
  page,
  request,
}) => {
  await signInAsAdmin(page)
  for (const tier of LICENSE_TIERS) {
    const { userId } = await signUpBuyer(baseURL)
    await buyLicense({ request, purchase: { tier, userId } })
    const card = await openLicenceCard({ appPage, page, userId })
    await revokeLicence({ appPage, card, page })
    await expect(licenceStatus({ card, page })).toHaveText(adminLicenseMessages.status.revoked)
  }

  await page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const tiers = panel({ page, title: licenses.title }).getByRole("list", { name: licenses.title })
  for (const tier of LICENSE_TIERS) {
    const name = pricingMessages.tiers[tier].name
    const item = tiers.getByRole("listitem").filter({ hasText: name })
    const countOf = (status: LicenseStatus): Locator => item.getByRole("definition").nth(LICENSE_STATUSES.indexOf(status))

    await expect(item.getByRole("term")).toHaveText(LICENSE_STATUSES.map((status) => licenses.status[status]))
    expect(await countIn(countOf(LICENSE_STATUS.REVOKED)), `${name} ${LICENSE_STATUS.REVOKED}`).toBeGreaterThanOrEqual(seeded({ tier, status: LICENSE_STATUS.REVOKED }) + 1)
    for (const status of STATUSES_PURCHASES_ADD_TO) {
      expect(await countIn(countOf(status)), `${name} ${status}`).toBeGreaterThanOrEqual(seeded({ tier, status }))
    }
  }
})

test("the dashboard counts the new accounts of the period and links the newest to their profiles", async ({ page }) => {
  await signInAsAdmin(page)

  await expect(statOf({ page, label: authDashboardMessages.signups.title })).toHaveText(/^\d[\d,]*/u)
  const newest = panel({ page, title: pagesAdminDashboardMessages.users.title })
  const profiles = newest.getByRole("list").getByRole("link")
  await expect(profiles).not.toHaveCount(0)
  for (const profile of await profiles.all()) {
    await expect(profile).toHaveAttribute("href", /^\/admin\/users\/[^/]+$/u)
  }
  await expect(newest.getByRole("link", { name: `View all: ${pagesAdminDashboardMessages.users.title}` })).toHaveAttribute("href", ROUTES.ADMIN.USERS.ALL)
})

test("the dashboard's recent activity lists a ban the admin just made, with the account and the admin, and leads to the audit log", async ({
  appPage,
  baseURL,
  page,
}) => {
  const name = "Recently Banned"
  await signInAsAdmin(page)
  const headers = { [IP_ADDRESS_HEADER]: ownAddress(), Origin: baseURL ?? LOCAL_SERVER_ORIGIN }
  const created = await page.request.post("/api/auth/admin/create-user", {
    data: { email: `banned.${crypto.randomUUID()}@example.test`, name, password: TEST_PASSWORD, role: ROLE_CODES.CUSTOMER },
    headers,
  })
  expect(created.ok()).toBe(true)
  const { id } = createdUserSchema.parse(await created.json()).user
  const banned = await page.request.post("/api/auth/admin/ban-user", { data: { userId: id }, headers })
  expect(banned.ok()).toBe(true)

  await page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()

  const activity = panel({ page, title: pagesAdminDashboardMessages.activity.title })
  const profile = page.locator(`a[href="${ROUTES.ADMIN.USERS.INDEX}/${id}"]`)
  const entry = activity.getByRole("listitem").filter({ has: profile })
  await expect(entry).toContainText(auditLogMessages.actions.ban)
  await expect(entry).toContainText(`by ${admin.name}`)
  await expect(entry.locator(profile)).toHaveAccessibleName(name)
  await expect(activity.getByRole("link", { name: `View all: ${pagesAdminDashboardMessages.activity.title}` })).toHaveAttribute(
    "href",
    ROUTES.ADMIN.USERS.AUDIT_LOG,
  )
})

test("the figures of the period sit in one row and line up however their labels and changes wrap", async ({ page }) => {
  await signInAsAdmin(page)

  const figures = page.locator("dl").first().locator(":scope > div > dd > span:first-child")
  await expect(figures.first()).toBeVisible()
  const tops = await figures.evaluateAll((elements) => elements.map((element) => Math.round(element.getBoundingClientRect().top)))
  expect(tops.length).toBeGreaterThan(1)
  expect(new Set(tops).size).toBe(1)
})

test("a dashboard figure whose source fails says it is unavailable, and the other figures and the panels still show, on a load and a change of period", async ({
  appPage,
  page,
}) => {
  const { id } = await builtServerFunction("getNewSubscribers")
  const failing = statOf({ page, label: newsletterDashboardMessages.newSubscribers })
  const working = [paymentsDashboardMessages.netRevenue, paymentsDashboardMessages.paidOrders, authDashboardMessages.signups.title, coursesDashboardMessages.newLearners]
  await signInAsAdmin(page)
  await page.setExtraHTTPHeaders({ [FAILING_TABLE_HEADER]: getTableName(newsletterSubscriber), [IP_ADDRESS_HEADER]: ownAddress() })

  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  for (const label of working) {
    await expect(statOf({ page, label })).toContainText("30 days")
  }
  const activity = panel({ page, title: pagesAdminDashboardMessages.activity.title })
  await expect(activity.getByRole("listitem").or(activity.getByText(auditLogMessages.empty, { exact: true })).first()).toBeVisible()
  await expect(panel({ page, title: pagesAdminDashboardMessages.users.title }).getByRole("list").getByRole("link")).not.toHaveCount(0)
  await failing.waitFor()
  await expect(failing).toHaveText(pagesAdminDashboardMessages.unavailable.stat)
  await expect(page.getByText(pagesAdminDashboardMessages.unavailable.panel)).toHaveCount(0)

  const periodFailed = failedAnswer({ page, path: `${SERVER_FUNCTION_PATH}${id}` })
  await page.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_90_DAYS) }).click()
  await expect(page).toHaveURL(new RegExp(`\\?period=${TIME_RANGE.LAST_90_DAYS}$`, "u"))
  for (const label of working) {
    await expect(statOf({ page, label })).toContainText("90 days")
  }
  await periodFailed
  await failing.waitFor()
  await expect(failing).toHaveText(pagesAdminDashboardMessages.unavailable.stat)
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
    for (const card of await page.locator("[data-slot=card]").all()) {
      const box = await card.boundingBox()
      expect(!box || box.x + box.width <= width).toBe(true)
    }
    expect(await descriptionsBesideActions(page)).toStrictEqual([])
  })

  for (const locale of CHART_LOCALES) {
    test(`the revenue chart's axis fits the ticks of every currency in ${locale}`, async ({ page }) => {
      await signInAsAdmin(page)
      await page.goto(localizePathname({ locale, pathname: ROUTES.ADMIN.INDEX }), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await new BasePage(page).waitForAppReady()

      const revenuePanel = page.locator("[data-slot=card]").filter({ has: page.getByRole("tablist") })
      const tabs = revenuePanel.getByRole("tab")
      await expect(tabs.first()).toBeVisible()
      for (const tab of await tabs.all()) {
        await tab.click()
        await expect(tab).toHaveAttribute("aria-selected", "true")
        await expect.poll(async () => clippedTicks(revenuePanel), await tab.innerText()).toStrictEqual([])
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

  await page.keyboard.press("ControlOrMeta+k")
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
  await expect(sales.getByRole("link", { exact: true, name: navigationPaymentsMessages.admin.orders })).toHaveAttribute("aria-current", "page")
  await page.screenshot({ animations: "disabled", path: testInfo.outputPath("admin-sidebar-1280.png") })

  await page.setViewportSize({ height: 844, width: 390 })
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

    const response = await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await new BasePage(page).waitForAppReady()

    expect(response?.status()).toBe(HTTP_STATUS.NOT_FOUND)
    await expect(page.getByRole("heading", { level: 1, name: notFoundMessages.title })).toBeVisible()
  })
}

test("a customer is sent to the workspace and never sees the dashboard's figures", async ({ page }) => {
  await new AuthPage(page).signIn(customer.email)
  await expect(page).toHaveURL(/\/app\/?$/u)

  await page.goto("/admin", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await new BasePage(page).waitForAppReady()

  await expect(page).toHaveURL(/\/app\/?$/u)
  await expect(page.getByRole("heading", { name: revenue.title })).toHaveCount(0)
  await expect(page.getByText(TEST_REVENUE.last30Days.net)).toHaveCount(0)
})
