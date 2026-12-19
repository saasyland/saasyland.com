import type { Page, Request } from "@playwright/test"
import * as zod from "zod"

import { LOCAL_SERVER_ORIGIN } from "~/src/platform/local-server"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { expect, test } from "~/e2e/fixtures/auth"
import { filterDialog } from "~/e2e/fixtures/data-grid"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json" with { type: "json" }
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"

const [admin, customer] = TEST_ACCOUNTS
const { actions, table } = auditLogMessages

const SERVER_FUNCTION_PATH = "/_serverFn/"

const createdUserSchema = zod.object({ user: zod.object({ id: zod.string() }) })

const serverErrorSchema = zod.object({
  p: zod.object({ v: zod.tuple([zod.object({ s: zod.object({ message: zod.object({ s: zod.string() }) }) })]) }),
})

const clientHeaders = (origin: string): Record<string, string> => ({
  [IP_ADDRESS_HEADER]: ownAddress(),
  Origin: origin,
})

const auditLogTable = (page: Page) => page.getByRole("table", { name: auditLogMessages.title })

const userActions = ({ name, page }: { readonly name: string; readonly page: Page }) => page.getByRole("button", { name: `Actions for ${name}`, exact: true })

const chooseUserAction = async ({ action, name, page }: { readonly action: string; readonly name: string; readonly page: Page }): Promise<void> => {
  await userActions({ page, name }).click()
  await page.getByRole("menuitem", { name: action }).click()
}

const openAuditLog = async ({ page, search }: { readonly page: Page; readonly search: string }): Promise<void> => {
  await page.goto("/admin/users/audit-log", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await page.getByRole("searchbox", { name: auditLogMessages.search }).fill(search)
}

test("the audit log names the admin who banned, unbanned, impersonated, promoted and deleted an account, and filters by action", async ({
  appPage,
  authPage,
  baseURL,
  page,
}) => {
  const origin = baseURL ?? LOCAL_SERVER_ORIGIN
  const name = "Audited Customer"
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await appPage.waitForAppReady()
  const created = await page.request.post("/api/auth/admin/create-user", {
    data: { email: `audited.${crypto.randomUUID()}@example.test`, name, password: TEST_PASSWORD, role: ROLE_CODES.CUSTOMER },
    headers: clientHeaders(origin),
  })
  expect(created.ok()).toBe(true)
  const { id } = createdUserSchema.parse(await created.json()).user

  await page.goto(`/admin/users/${id}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await chooseUserAction({ page, name, action: "Ban user" })
  await page.getByRole("alertdialog", { name: "Ban user?" }).getByRole("button", { name: "Ban user" }).click()
  await expect(page.getByText("User banned.")).toBeVisible()
  await chooseUserAction({ page, name, action: "Unban user" })
  await expect(page.getByText("User unbanned.")).toBeVisible()
  await chooseUserAction({ page, name, action: "Impersonate" })
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()
  await page.getByRole("region", { name: "Impersonation", exact: true }).getByRole("button", { name: "Stop impersonating" }).click()
  await expect(page).toHaveURL(new RegExp(`/admin/users/${id}$`, "u"))
  await appPage.waitForAppReady()
  await chooseUserAction({ page, name, action: "Change role" })
  await page.getByRole("menuitemradio", { name: "Admin" }).click()
  await expect(page.getByText(`${name} now has the Admin role.`)).toBeVisible()
  await chooseUserAction({ page, name, action: "Delete user" })
  await page.getByRole("alertdialog", { name: "Delete user?" }).getByRole("button", { name: "Delete user" }).click()
  await expect(page).toHaveURL(/\/admin\/users\/all$/u)

  await openAuditLog({ page, search: id })
  const rows = auditLogTable(page).locator("tbody tr")
  await expect(rows).toHaveCount(6)
  await expect(rows.locator("td:nth-child(3)")).toHaveText([
    actions.delete,
    actions["set-role"],
    actions["stop-impersonating"],
    actions.impersonate,
    actions.unban,
    actions.ban,
  ])
  await expect(rows.locator("td:nth-child(4)")).toHaveText(Array.from({ length: 6 }, () => `${admin.name}${admin.email}`))
  await expect(rows.locator("td:nth-child(5)")).toHaveText(Array.from({ length: 6 }, () => `${table.deletedAccount}${id}`))
  await expect(rows.nth(1).locator("td:nth-child(6)")).toHaveText("New role: Admin")

  await page.getByRole("button", { name: new RegExp(`^${gridMessages.filters.filter}`, "u") }).click()
  const filters = filterDialog(page)
  await filters.getByRole("option", { name: new RegExp(`^${table.headers.action}`, "u") }).click()
  await filters.getByRole("option", { exact: true, name: actions.ban }).click()
  await page.keyboard.press("Escape")
  await expect(rows).toHaveCount(1)
  await expect(rows.locator("td:nth-child(3)")).toHaveText(actions.ban)
})

test.describe("on a phone", () => {
  test.use({ viewport: { height: 844, width: 390 } })

  test("the users tabs scroll sideways to show the open audit log tab, and the page stays in place", async ({ appPage, authPage, page }) => {
    await authPage.signIn(admin.email)
    await expect(page).toHaveURL(/\/admin\/?$/u)
    await page.goto("/pl-PL/admin/users/audit-log", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    await expect(page.getByRole("tab", { selected: true })).toBeInViewport()
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 })
  })
})

test("a customer and a signed-out visitor are refused the audit log, and the page sends a customer to the workspace", async ({
  appPage,
  authPage,
  baseURL,
  page,
  playwright,
}) => {
  const origin = baseURL ?? LOCAL_SERVER_ORIGIN
  const marker = `refused-${crypto.randomUUID()}`
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await appPage.waitForAppReady()
  const read = page.waitForRequest((request: Request) => request.url().includes(SERVER_FUNCTION_PATH) && decodeURIComponent(request.url()).includes(marker))
  await openAuditLog({ page, search: marker })
  const request = await read
  const headers = Object.fromEntries(Object.entries(request.headers()).filter(([header]) => header !== "cookie"))
  await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()

  const signedIn = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: clientHeaders(origin) })
  expect((await signedIn.post("/api/auth/sign-in/email", { data: { email: customer.email, password: TEST_PASSWORD } })).ok()).toBe(true)
  const visitor = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: clientHeaders(origin) })
  for (const [requester, refusal] of [
    [signedIn, ERROR_CODES.FORBIDDEN],
    [visitor, ERROR_CODES.UNAUTHORIZED],
  ] as const) {
    const response = await requester.get(request.url(), { headers: { ...headers, origin } })
    expect(serverErrorSchema.parse(await response.json()).p.v[0].s.message.s).toBe(refusal)
  }
  await signedIn.dispose()
  await visitor.dispose()

  await page.context().clearCookies()
  await authPage.signIn(customer.email)
  await expect(page).toHaveURL(/\/app\/?$/u)
  await page.goto("/admin/users/audit-log", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(/\/app\/?$/u)
})
