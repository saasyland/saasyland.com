import type { Page } from "@playwright/test"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"

import { TEST_ADMIN, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { TABLE_ROW_SEARCH } from "~/e2e/data/table-rows"
import { PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, signInAsAdmin, signInThroughTheApi, test } from "~/e2e/fixtures/auth"
import { expectViewInAddress, filterByOption, filterDialog } from "~/e2e/fixtures/data-grid"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { headersWithoutCookies, readCarrying, serverErrorCode } from "~/e2e/fixtures/server-functions"
import { chooseUserAction, createUser } from "~/e2e/fixtures/users"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { actions, table } = auditLogMessages

const AUDITED_ACTIONS = [
  actions.delete,
  actions["set-role"],
  actions["stop-impersonating"],
  actions.impersonate,
  actions.unban,
  actions.ban,
  actions.create,
]

const auditLogTable = (page: Page) => page.getByRole("table", { name: auditLogMessages.title })

const openAuditLog = async ({
  appPage,
  page,
  search,
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly search: string
}): Promise<void> => {
  await appPage.open(ROUTES.ADMIN.USERS.AUDIT_LOG)
  await waitForHydration(page.getByRole("main"))
  await page.getByRole("searchbox", { name: auditLogMessages.search }).fill(search)
}

test("the audit log names the admin who created, banned, unbanned, impersonated, promoted and deleted an account, and filters by action", async ({
  appPage,
  origin,
  page,
}) => {
  const name = "Audited Customer"
  await signInAsAdmin(page)
  const { id } = await createUser({ name, origin, request: page.request })

  await test.step("ban the account and unban it", async () => {
    await appPage.open(`/admin/users/${id}`)
    await chooseUserAction({ action: "Ban user", name, page })
    await page.getByRole("alertdialog", { name: "Ban user?" }).getByRole("button", { name: "Ban user" }).click()
    await expect(page.getByText("User banned.")).toBeVisible()
    await chooseUserAction({ action: "Unban user", name, page })
    await expect(page.getByText("User unbanned.")).toBeVisible()
  })

  await test.step("impersonate the account and stop", async () => {
    await chooseUserAction({ action: "Impersonate", name, page })
    await expect(page).toHaveURL(/\/app\/?$/u)
    await appPage.waitForAppReady()
    await page.getByRole("region", { exact: true, name: "Impersonation" }).getByRole("button", { name: "Stop impersonating" }).click()
    await expect(page).toHaveURL(new RegExp(`/admin/users/${id}$`, "u"))
    await appPage.waitForAppReady()
  })

  await test.step("make the account an admin and delete it", async () => {
    await chooseUserAction({ action: "Change role", name, page })
    await page.getByRole("menuitemradio", { name: "Admin" }).click()
    await expect(page.getByText(`${name} now has the Admin role.`)).toBeVisible()
    await chooseUserAction({ action: "Delete user", name, page })
    await page.getByRole("alertdialog", { name: "Delete user?" }).getByRole("button", { name: "Delete user" }).click()
    await expect(page).toHaveURL(/\/admin\/users\/all$/u)
  })

  await openAuditLog({ appPage, page, search: id })
  const rows = auditLogTable(page).locator("tbody tr")

  await test.step("the log lists every action with the admin and the deleted account, newest first", async () => {
    await expect(rows).toHaveCount(AUDITED_ACTIONS.length)
    await expect(rows.locator("td:nth-child(3)")).toHaveText(AUDITED_ACTIONS)
    await expect(rows.locator("td:nth-child(4)")).toHaveText(AUDITED_ACTIONS.map(() => `${TEST_ADMIN.name}${TEST_ADMIN.email}`))
    await expect(rows.locator("td:nth-child(5)")).toHaveText(AUDITED_ACTIONS.map(() => `${table.deletedAccount}${id}`))
    await expect(rows.nth(1).locator("td:nth-child(6)")).toHaveText("New role: Admin")
  })

  await test.step("filter the log by the ban", async () => {
    await page.getByRole("button", { name: new RegExp(`^${gridMessages.filters.filter}`, "u") }).click()
    const filters = filterDialog(page)
    await filters.getByRole("option", { name: new RegExp(`^${table.headers.action}`, "u") }).click()
    await filters.getByRole("option", { exact: true, name: actions.ban }).click()
    await page.keyboard.press("Escape")
    await expect(rows).toHaveCount(1)
    await expect(rows.locator("td:nth-child(3)")).toHaveText(actions.ban)
  })
})

test.describe("on a phone", () => {
  test.use({ viewport: PHONE_VIEWPORT })

  test("the users tabs wrap onto another row, so each of them is in view beside the open audit log tab, and the page stays in place", async ({
    appPage,
    page,
  }) => {
    await signInAsAdmin(page)
    await appPage.open(`/pl-PL${ROUTES.ADMIN.USERS.AUDIT_LOG}`)

    const tabs = page.getByRole("tab")
    await expect(tabs).toHaveCount(ADMIN_NAVIGATION.USER_TABS.length)
    for (const tab of await tabs.all()) {
      await expect(tab).toBeInViewport({ ratio: 1 })
    }

    await expect(page.getByRole("tab", { selected: true })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 })
  })
})

test("a customer and a signed-out visitor are refused the audit log, and the page sends a customer to the workspace", async ({
  authPage,
  origin,
  page,
  playwright,
}) => {
  const marker = `refused-${crypto.randomUUID()}`
  await signInAsAdmin(page)
  const read = readCarrying({ marker, page })
  await openAuditLog({ appPage: authPage, page, search: marker })
  const request = await read
  await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()

  const signedIn = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { ...clientHeaders(), Origin: origin } })
  await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: signedIn })
  const visitor = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { ...clientHeaders(), Origin: origin } })
  for (const [requester, refusal] of [
    [signedIn, ERROR_CODES.FORBIDDEN],
    [visitor, ERROR_CODES.UNAUTHORIZED],
  ] as const) {
    const response = await requester.get(request.url(), { headers: { ...headersWithoutCookies(request), origin } })
    expect(await serverErrorCode(response)).toBe(refusal)
  }

  await signedIn.dispose()
  await visitor.dispose()

  await page.context().clearCookies()
  await authPage.signIn(TEST_CUSTOMER.email)
  await expect(page).toHaveURL(/\/app\/?$/u)
  await page.goto(ROUTES.ADMIN.USERS.AUDIT_LOG, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(/\/app\/?$/u)
})

test("the audit log keeps its filter, sorting and page in the address", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await expectViewInAddress({
    appPage,
    filter: (grid) => filterByOption({ column: table.headers.action, grid, option: actions[AUDIT_LOG.ACTION.REVOKE_SESSION] }),
    label: auditLogMessages.title,
    page,
    path: ROUTES.ADMIN.USERS.AUDIT_LOG,
    search: TABLE_ROW_SEARCH,
    sortedColumn: table.headers.createdAt,
  })
})
