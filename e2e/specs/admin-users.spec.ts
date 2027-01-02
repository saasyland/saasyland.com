import type { APIRequestContext, Browser, BrowserContextOptions, Locator, Page, Request, Route } from "@playwright/test"
import { STACK_DEFAULTS } from "@saasyland/stack"
import { API_ENDPOINT } from "@saasyland/stack/api"
import assert from "node:assert/strict"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { SEO } from "~/src/modules/_core/constants/seo"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { User } from "~/src/modules/user/user.types"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { buildTitle } from "~/src/lib/seo/seo"

import { TEST_ADMIN, TEST_CUSTOMER, TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_BUNDLE } from "~/e2e/data/licenses"
import type { E2e } from "~/e2e/e2e.types"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { expect, expireCookieCache, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { cardTitled, detailOf } from "~/e2e/fixtures/cards"
import { CLI_ACTIVATION, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { expectViewInAddress, filterByOption, gridOf } from "~/e2e/fixtures/data-grid"
import { FIREFOX_ON_WINDOWS, SAFARI_ON_IPHONE, expectSignedOut, openSignedInDevice } from "~/e2e/fixtures/devices"
import { expectPasswordChangedEmail } from "~/e2e/fixtures/emails"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { buyLicense, deliverPaidOrder } from "~/e2e/fixtures/license"
import { SERVER_FUNCTIONS, builtServerFunction, serverFunctionRequests } from "~/e2e/fixtures/server-functions"
import { confirmAfterSignIn } from "~/e2e/fixtures/sign-up"
import { turnOnTestTwoFactor } from "~/e2e/fixtures/two-factor"
import { accountDetail, chooseUserAction, reloadProfile, userActions, usersTable } from "~/e2e/fixtures/users"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import authErrors from "~/messages/en-US/auth.errors.json" with { type: "json" }
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import statusLabels from "~/messages/en-US/components.custom.user-status-badge.json" with { type: "json" }
import notFoundMessages from "~/messages/en-US/errors.not-found.json" with { type: "json" }
import usersMessages from "~/messages/en-US/pages.admin.users.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { headers } = usersMessages.table

const NEW_PASSWORD = "AdminChosenPassword789!"

const GET_USERS_FUNCTION = "getUsers"

const BROWSER_TIMEZONE = "America/Los_Angeles"
const BROWSER_TIME = new Date("2026-11-16T00:05:00Z")

const addUser = async ({
  appPage,
  name,
  page,
}: {
  readonly appPage: BasePage
  readonly name: string
  readonly page: Page
}): Promise<E2e["createdUser"]> => {
  const email = `managed.${crypto.randomUUID()}@example.test`
  await appPage.open(ROUTES.ADMIN.USERS.ALL)
  await page.getByRole("button", { exact: true, name: "Add user" }).click()
  const dialog = page.getByRole("dialog", { name: "Add user" })
  await dialog.getByRole("textbox", { name: "Name" }).fill(name)
  await dialog.getByRole("textbox", { name: "Email" }).fill(email)
  await dialog.getByLabel("Password").fill(TEST_PASSWORD)
  await dialog.getByRole("button", { exact: true, name: "Add user" }).click()
  await expect(page).toHaveURL(/\/admin\/users\/(?!all$)[^/]+$/u)
  await expect(page.getByRole("heading", { level: 2, name })).toBeVisible()

  const id = testingZodSchemas.text.parse(new URL(page.url()).pathname.split("/").at(-1))

  return { email, id }
}

const licenceDetail = ({ label, page }: { readonly label: string; readonly page: Page }): Locator =>
  detailOf({ card: cardTitled({ page, title: "Licence" }), label })

const openVerifiedDevice = async ({
  browser,
  contextOptions = {},
  email,
  request,
}: {
  readonly browser: Browser
  readonly contextOptions?: BrowserContextOptions
  readonly email: User["select"]["email"]
  readonly request: APIRequestContext
}): Promise<E2e["device"]> => {
  const device = await openSignedInDevice({ browser, contextOptions, email })
  await confirmAfterSignIn({ authPage: device.authPage, email, page: device.page, request })
  await expect(device.page).toHaveURL(/\/app\/?$/u)

  return device
}

const FIRST_PAGE_RANGE = gridMessages.pagination.range
  .replace("{from, number}", "1")
  .replace("{to, number}", String.raw`\d+`)
  .replace("{total, number}", String.raw`(?<total>\d+)`)
const PAGE_RANGE = new RegExp(`^${FIRST_PAGE_RANGE}$`, "u")

test("admin sorts the user table by name in both directions", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.USERS.ALL)

  const table = usersTable(page)
  const userHeader = table.getByRole("columnheader", { name: new RegExp(`^${headers.user}`, "u") })
  const sortByUser = table.getByRole("button", { exact: true, name: headers.user })
  const names = table.locator("tbody tr td:nth-child(2) a")

  await test.step("sort by user, and the names go up", async () => {
    await sortByUser.click()
    await expect(userHeader).toHaveAttribute("aria-sort", "ascending")
    await expect(table).toHaveAttribute("aria-busy", "false")
    const ascending = await names.allTextContents()
    expect(ascending.length).toBeGreaterThan(1)
    await expect(names).toHaveText(ascending.toSorted(codeUnitOrder))
  })

  await test.step("sort by user again, and the names go down", async () => {
    await sortByUser.click()
    await expect(userHeader).toHaveAttribute("aria-sort", "descending")
    await expect(table).toHaveAttribute("aria-busy", "false")
    const descending = await names.allTextContents()
    expect(descending.length).toBeGreaterThan(1)
    await expect(names).toHaveText(descending.toSorted(codeUnitOrder).toReversed())
  })
})

test("admin selects a range of users with Shift and then every row", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.USERS.ALL)

  const table = usersTable(page)
  const rowCheckboxes = table.getByRole("checkbox", { name: gridMessages.selection.selectRow })
  const rowCheckboxBoxes = table.locator('tbody [data-slot="checkbox"]')
  const checkedRows = table.getByRole("checkbox", { checked: true, name: gridMessages.selection.selectRow })
  const selectionRegion = page.getByRole("region", { name: gridMessages.selection.region })
  await expect(rowCheckboxBoxes.nth(2)).toBeVisible()
  const shown = await rowCheckboxes.count()

  await test.step("select three rows with Shift and a click, and clear the first two with Shift and Space", async () => {
    await rowCheckboxBoxes.nth(0).click()
    await rowCheckboxBoxes.nth(2).click({ modifiers: ["Shift"] })
    await expect(checkedRows).toHaveCount(3)
    await expect(rowCheckboxes.nth(1)).toBeChecked()
    await rowCheckboxes.nth(1).focus()
    await page.keyboard.press("Shift+Space")
    await expect(rowCheckboxes.nth(0)).toBeChecked()
    await expect(checkedRows).toHaveCount(1)
  })

  await test.step("select every row on the page", async () => {
    await table.getByRole("checkbox", { name: gridMessages.selection.selectPage }).focus()
    await page.keyboard.press("Space")
    await expect(rowCheckboxes.first()).toBeChecked()
    await expect(rowCheckboxes.last()).toBeChecked()
    await expect(selectionRegion).toContainText(String(shown))
  })
})

test("the admin finds users by name or email and filters them by role and status on the server", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.USERS.ALL)
  const grid = gridOf({ label: usersMessages.table.label, page })
  const rows = usersTable(page).locator("tbody tr")
  const search = page.getByRole("searchbox", { name: usersMessages.table.search })

  await test.step("search by email and by name, and filter by a status the customer does not have", async () => {
    await search.fill(TEST_CUSTOMER.email)
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText(TEST_CUSTOMER.name)
    await search.fill(TEST_CUSTOMER.name)
    await expect(rows.filter({ hasText: TEST_CUSTOMER.email })).toHaveCount(1)

    await filterByOption({ column: headers.status, grid, option: statusLabels.pending })
    await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()
    await page.getByRole("button", { name: gridMessages.filters.remove.replace("{column}", headers.status) }).click()
    await expect(rows).toHaveCount(1)
  })

  await test.step("filter by role, search past it to an empty table, and clear the search and the filters", async () => {
    await search.fill(TEST_ADMIN.email)
    await filterByOption({ column: headers.role, grid, option: usersMessages.filters.role.options.admin })
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText(TEST_ADMIN.name)
    await search.fill(TEST_CUSTOMER.email)
    await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()
    await page.getByRole("button", { name: gridMessages.empty.clear }).click()
    await expect(search).toHaveValue("")
    await expect(page.getByRole("group", { name: gridMessages.filters.active })).toHaveCount(0)
    await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toHaveCount(0)
  })

  await test.step("the first page shows every user again, up to the page size", async () => {
    const range = page.getByText(PAGE_RANGE)
    await expect(range).toBeVisible()
    const total = Number(PAGE_RANGE.exec(await range.innerText())?.groups?.["total"])
    expect(total).toBeGreaterThan(1)
    await expect(rows).toHaveCount(Math.min(total, PAGINATION.PAGE_SIZE.DEFAULT))
  })
})

test("the admin hides and shows the users' columns, keeps the layout after a reload and resets it", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.USERS.ALL)

  const headerNames = usersTable(page).getByRole("columnheader")
  const defaults = ["", headers.user, headers.role, headers.status, headers.emailVerified, headers.createdAt, gridMessages.actions.header]
  await expect(headerNames).toHaveText(defaults)

  await page.getByRole("button", { name: gridMessages.toolbar.columns }).click()
  await page.getByRole("menuitemcheckbox", { name: headers.emailVerified }).click()
  await page.getByRole("menuitemcheckbox", { name: headers.timezone }).click()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu")).toHaveCount(0)
  await page.getByRole("button", { name: `${headers.role} column options` }).click()
  await page.getByRole("menuitem", { name: gridMessages.column.hide }).click()

  const arranged = ["", headers.user, headers.status, headers.timezone, headers.createdAt, gridMessages.actions.header]
  await expect(headerNames).toHaveText(arranged)
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(headerNames).toHaveText(arranged)
  await expect(page.getByRole("columnheader", { name: new RegExp(`^${headers.user}`, "u") })).toHaveCSS("position", "sticky")

  await page.getByRole("button", { name: gridMessages.toolbar.reset }).click()
  await expect(headerNames).toHaveText(defaults)
})

test("admin adds a user, renames them and makes them an admin, who opens the console once two-factor authentication is on", async ({
  appPage,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin(page)
  const { email } = await addUser({ appPage, name: "Managed Customer", page })
  await expect(accountDetail({ label: "Role", page })).toHaveText("Customer")

  await test.step("rename the user", async () => {
    await userActions({ name: "Managed Customer", page }).click()
    await page.getByRole("menuitem", { name: "Edit user" }).click()
    const edit = page.getByRole("dialog", { name: "Edit user" })
    await edit.getByRole("textbox", { name: "Name" }).fill("Managed Admin")
    await edit.getByRole("button", { exact: true, name: "Save" }).click()
    await expect(page.getByRole("heading", { level: 2, name: "Managed Admin" })).toBeVisible()
  })

  await test.step("make them an admin, who can no longer be impersonated", async () => {
    await userActions({ name: "Managed Admin", page }).click()
    await page.getByRole("menuitem", { name: "Change role" }).click()
    await page.getByRole("menuitemradio", { name: "Admin" }).click()
    await expect(accountDetail({ label: "Role", page })).toHaveText("Admin")

    await userActions({ name: "Managed Admin", page }).click()
    await expect(page.getByRole("menuitem", { name: "Edit user" })).toBeVisible()
    await expect(page.getByRole("menuitem", { name: "Impersonate" })).toHaveCount(0)
  })

  await test.step("the new admin confirms their address, sets up two-factor authentication and opens the console", async () => {
    await using promoted = await openSignedInDevice({ browser, email })
    await confirmAfterSignIn({ authPage: promoted.authPage, email, page: promoted.page, request })
    await expect(promoted.page).toHaveURL((url) => url.pathname === ROUTES.AUTH.TWO_FACTOR_SETUP)
    await turnOnTestTwoFactor({ email, request })
    await expireCookieCache(promoted.context)
    await promoted.page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(promoted.page).toHaveURL(/\/admin\/?$/u)
  })
})

test("a new user's profile opens without a request for the list the admin leaves, and the list shows the user when the admin goes back", async ({
  appPage,
  page,
}) => {
  await signInAsAdmin(page)
  const { id: list } = await builtServerFunction(GET_USERS_FUNCTION)
  const requests = serverFunctionRequests(page)

  const { email } = await addUser({ appPage, name: "Listed Customer", page })
  await appPage.waitForAppReady()
  expect(requests.filter((url) => url.includes(list))).toStrictEqual([])

  await page.goBack()
  await expect(page).toHaveURL((url) => url.pathname === ROUTES.ADMIN.USERS.ALL)
  await expect(usersTable(page).getByText(email, { exact: true })).toBeVisible()
})

test("admin impersonates a customer and stops impersonating", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  const { email, id } = await addUser({ appPage, name: "Impersonated Customer", page })

  await userActions({ name: "Impersonated Customer", page }).click()
  await page.getByRole("menuitem", { name: "Impersonate" }).click()
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()
  const banner = page.getByRole("region", { exact: true, name: "Impersonation" })
  await expect(banner).toContainText(`You are signed in as Impersonated Customer (${email}) from your admin account.`)
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(banner).toBeVisible()
  for (const colorScheme of COLOR_SCHEMES) {
    await page.emulateMedia({ colorScheme })
    expect(await accessibilityViolations(page)).toStrictEqual([])
  }

  await banner.getByRole("button", { name: "Stop impersonating" }).click()
  await expect(page).toHaveURL(new RegExp(`/admin/users/${id}$`, "u"))
  await expect(page.getByRole("heading", { level: 2, name: "Impersonated Customer" })).toBeVisible()
  await appPage.open(ROUTES.APP.INDEX)
  await expect(page.getByRole("region", { exact: true, name: "Impersonation" })).toHaveCount(0)
})

test("stopping an impersonation waits for the session read in flight, and the admin stays signed in", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  const { id } = await addUser({ appPage, name: "Polled Customer", page })
  await chooseUserAction({ action: "Impersonate", name: "Polled Customer", page })
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()

  const { impersonationCookies, read } = await test.step("hold the session read that the impersonated page makes", async () => {
    const inFlight = Promise.withResolvers<Route>()
    await page.route(
      SERVER_FUNCTIONS,
      (route) => {
        inFlight.resolve(route)
      },
      { times: 1 },
    )
    const held = await inFlight.promise
    const cookies = await page.context().cookies()

    return { impersonationCookies: cookies.map(({ name, value }) => `${name}=${value}`).join("; "), read: held }
  })

  const stops: Request[] = []
  page.on("request", (request) => {
    if (request.url().includes(ROUTES.API.AUTH.ADMIN_STOP_IMPERSONATING)) {
      stops.push(request)
    }
  })

  await test.step("press Stop impersonating, which asks the server only once the read has ended", async () => {
    const stop = page.getByRole("region", { exact: true, name: "Impersonation" }).getByRole("button", { name: "Stop impersonating" })
    await stop.click()
    await expect(stop).toHaveAttribute("data-pending", "true")
    expect(stops).toStrictEqual([])
    await read.fulfill({
      response: await read.fetch({ headers: { ...(await read.request().allHeaders()), cookie: impersonationCookies } }),
    })
  })

  await expect(page).toHaveURL(new RegExp(`/admin/users/${id}$`, "u"))
  await expect(page.getByRole("heading", { level: 2, name: "Polled Customer" })).toBeVisible()
  expect(stops).toHaveLength(1)
  await reloadProfile({ appPage, page })
  await expect(page.getByRole("heading", { level: 2, name: "Polled Customer" })).toBeVisible()
})

test("a user the admin adds verifies their email, signs in and is signed out when the admin revokes every session", async ({
  appPage,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin(page)
  const { email, id } = await addUser({ appPage, name: "Signed In Customer", page })
  await expect(page.getByText("No active sessions.")).toBeVisible()

  await using device = await openVerifiedDevice({ browser, email, request })

  await appPage.open(`/admin/users/${id}`)
  const sessions = cardTitled({ page, title: "Sessions" })
  await expect(sessions.getByRole("listitem")).toHaveCount(1)
  await sessions.getByRole("button", { name: "Revoke all" }).click()
  await page
    .getByRole("alertdialog", { name: usersMessages.profile.sessions.revokeAllDialog.title })
    .getByRole("button", { name: "Revoke all" })
    .click()
  await expect(sessions.getByText("No active sessions.")).toBeVisible()

  await expectSignedOut({ page: device.page, path: ROUTES.APP.INDEX })
})

test("revoking one of a user's sessions signs out that browser and keeps the others", async ({ appPage, browser, page, request }) => {
  await signInAsAdmin(page)
  const { email } = await addUser({ appPage, name: "Two Device Customer", page })
  await using firefox = await openVerifiedDevice({ browser, contextOptions: { userAgent: FIREFOX_ON_WINDOWS }, email, request })
  await using iphone = await openSignedInDevice({ browser, contextOptions: { userAgent: SAFARI_ON_IPHONE }, email })
  await expect(iphone.page).toHaveURL(/\/app\/?$/u)

  await reloadProfile({ appPage, page })
  const sessions = cardTitled({ page, title: "Sessions" }).getByRole("listitem")
  await expect(sessions).toHaveCount(2)
  await sessions.filter({ hasText: "Firefox on Windows" }).getByRole("button", { exact: true, name: "Revoke" }).click()
  await expect(page.getByText("Session revoked.")).toBeVisible()
  await expect(sessions).toHaveCount(1)
  await expect(sessions.filter({ hasText: "Firefox on Windows" })).toHaveCount(0)

  await expectSignedOut({ page: firefox.page, path: ROUTES.APP.INDEX })
  await iphone.page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(iphone.page).toHaveURL(/\/app\/?$/u)
})

test("banning a user ends their sessions and refuses their sign-in, and unbanning lets them sign in again", async ({
  appPage,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin(page)
  const { email } = await addUser({ appPage, name: "Banned Customer", page })
  await using device = await openVerifiedDevice({ browser, email, request })

  await test.step("the admin bans the customer, whose sessions end", async () => {
    await reloadProfile({ appPage, page })
    await userActions({ name: "Banned Customer", page }).click()
    await page.getByRole("menuitem", { name: "Ban user" }).click()
    await page.getByRole("alertdialog", { name: "Ban user?" }).getByRole("button", { name: "Ban user" }).click()
    await expect(page.getByText("User banned.")).toBeVisible()
    await expect(accountDetail({ label: "Status", page })).toHaveText("Banned")
    await expect(cardTitled({ page, title: "Sessions" }).getByText("No active sessions.")).toBeVisible()
  })

  await test.step("the user table shows the banned customer in colours that everyone can read", async () => {
    await appPage.open(ROUTES.ADMIN.USERS.ALL)
    await page.getByRole("searchbox", { name: usersMessages.table.search }).fill(email)
    const rows = usersTable(page).locator("tbody tr")
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText("Banned Customer")
    await expect(usersTable(page)).toHaveAttribute("aria-busy", "false")
    expect(await accessibilityViolations(page)).toStrictEqual([])
    await usersTable(page).getByRole("link", { name: "Banned Customer" }).click()
    await appPage.waitForAppReady()
  })

  await test.step("the customer is signed out, and their sign-in says the account is suspended", async () => {
    await expectSignedOut({ page: device.page, path: ROUTES.APP.INDEX })
    await device.authPage.submitSignIn({ email })
    await expect(device.page.getByText(authErrors.BANNED_USER)).toBeVisible()
    await expect(device.page).toHaveURL(/\/auth\/sign-in/u)
  })

  await test.step("the admin unbans the customer, who signs in again", async () => {
    await userActions({ name: "Banned Customer", page }).click()
    await page.getByRole("menuitem", { name: "Unban user" }).click()
    await expect(page.getByText("User unbanned.")).toBeVisible()
    await expect(accountDetail({ label: "Status", page })).toHaveText("Active")

    await device.authPage.submitSignIn({ email })
    await expect(device.page).toHaveURL(/\/app\/?$/u)
  })
})

test("the admin sets a new password for a user, which signs them out everywhere and emails them, and only the new password signs them in", async ({
  appPage,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin(page)
  const { email } = await addUser({ appPage, name: "Reset Customer", page })
  await using device = await openVerifiedDevice({ browser, email, request })

  await userActions({ name: "Reset Customer", page }).click()
  await page.getByRole("menuitem", { name: "Reset password" }).click()
  const dialog = page.getByRole("dialog", { name: "Reset password" })
  await dialog.getByLabel("New password").fill(NEW_PASSWORD)
  await dialog.getByRole("button", { name: "Reset password" }).click()
  await expect(page.getByText("Password reset successfully.")).toBeVisible()
  await expect(dialog).toHaveCount(0)

  await expectPasswordChangedEmail({ recipient: email, request })
  await expectSignedOut({ page: device.page, path: ROUTES.APP.INDEX })
  await device.authPage.submitSignIn({ email })
  await expect(device.page.getByText(authErrors.INVALID_EMAIL_OR_PASSWORD)).toBeVisible()
  await device.authPage.submitSignIn({ email, password: NEW_PASSWORD })
  await expect(device.page).toHaveURL(/\/app\/?$/u)
})

test("deleting a user removes them from the table, and their address can no longer sign in", async ({
  appPage,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin(page)
  const { email } = await addUser({ appPage, name: "Deleted Customer", page })
  await using device = await openVerifiedDevice({ browser, email, request })

  await userActions({ name: "Deleted Customer", page }).click()
  await page.getByRole("menuitem", { name: "Delete user" }).click()
  await page.getByRole("alertdialog", { name: "Delete user?" }).getByRole("button", { name: "Delete user" }).click()
  await expect(page.getByText("User deleted.")).toBeVisible()
  await expect(page).toHaveURL(/\/admin\/users\/all$/u)
  await appPage.waitForAppReady()
  await page.getByRole("searchbox", { name: usersMessages.table.search }).fill(email)
  await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()

  await expectSignedOut({ page: device.page, path: ROUTES.APP.INDEX })
  await device.authPage.submitSignIn({ email })
  await expect(device.page.getByText(authErrors.INVALID_EMAIL_OR_PASSWORD)).toBeVisible()
})

test("admin reads a buyer's licence, consent, first uses and refund terms on the profile", async ({ appPage, page, request }, testInfo) => {
  await signInAsAdmin(page)
  const { id } = await addUser({ appPage, name: "Licensed Buyer", page })
  const licence = cardTitled({ page, title: "Licence" })
  await expect(licence.getByText("This account has not bought a licence.")).toBeVisible()

  await deliverPaidOrder({ order: { tier: LICENSE.TIER.COMPLETE, userId: id, withdrawalConsent: true }, request })
  await reloadProfile({ appPage, page })

  await expect(licenceDetail({ label: "Tier", page })).toHaveText("Complete")
  await expect(licenceDetail({ label: "Status", page })).toHaveText("Active")
  await expect(licenceDetail({ label: "Consent to immediate delivery", page })).toHaveText(/^Given on /u)
  await expect(licenceDetail({ label: "First activation", page })).toHaveText("Never")
  await expect(licenceDetail({ label: "First template download", page })).toHaveText("Never")
  await expect(licenceDetail({ label: "First paid lesson opened", page })).toHaveText("Never")
  await expect(licenceDetail({ label: "Refund", page })).toHaveText(
    /^Refundable until .+\. The buyer consented to immediate delivery, the CLI has not downloaded templates with this licence, and no paid lesson has been opened yet\.$/u,
  )
  for (const colorScheme of COLOR_SCHEMES) {
    await page.emulateMedia({ colorScheme })
    expect(await accessibilityViolations(page)).toStrictEqual([])
    await licence.screenshot({ animations: "disabled", path: testInfo.outputPath(`admin-user-licence-${colorScheme}.png`) })
  }
})

test("admin reads the first CLI activation and the first template download on the buyer's profile, and the refund terms they end", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  await signInAsAdmin(page)
  const { id } = await addUser({ appPage, name: "Using Buyer", page })
  const { key } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId: id }, request })
  const connection = await machineConnection({ key, origin })

  const activationId = await test.step("activate the CLI, and the profile shows when, with the licence still refundable", async () => {
    const activation = await sendToApi({ connection, endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION })
    assert.ok(activation.success)
    await reloadProfile({ appPage, page })
    await expect(licenceDetail({ label: "First activation", page })).not.toHaveText("Never")
    await expect(licenceDetail({ label: "First template download", page })).toHaveText("Never")
    await expect(licenceDetail({ label: "Refund", page })).toHaveText(/^Refundable until /u)

    return activation.data.activationId
  })

  await test.step("download the templates, and the profile says that this ended the refund", async () => {
    const bundle = await sendToApi({
      connection,
      endpoint: API_ENDPOINT.BUNDLE,
      input: { body: { answers: STACK_DEFAULTS, version: TEST_BUNDLE.version }, params: { activationId } },
    })
    expect(bundle.success).toBe(true)
    await reloadProfile({ appPage, page })
    const firstDownload = licenceDetail({ label: "First template download", page })
    await expect(firstDownload).not.toHaveText("Never")
    const text = await firstDownload.innerText()
    const downloadedOn = text.trim()
    await expect(licenceDetail({ label: "Refund", page })).toHaveText(
      `Not refundable. The buyer consented to immediate delivery, and the CLI downloaded templates with this licence on ${downloadedOn}.`,
    )
  })
})

test.describe("a browser whose clock and time zone are not the server's", () => {
  test.use({ timezoneId: BROWSER_TIMEZONE })

  test("hydrates the dashboard and a user's sessions as the server printed them", async ({ appPage, page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.clock.setSystemTime(BROWSER_TIME)
    await signInAsAdmin(page)
    await appPage.open(ROUTES.ADMIN.INDEX)

    const response = await page.goto(`/admin/users/${TEST_ADMIN.id}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const html = (await response?.text()) ?? ""
    await appPage.waitForAppReady()
    const sessions = cardTitled({ page, title: "Sessions" })
    const activity = sessions.getByRole("listitem").first().locator("p").last()
    await waitForHydration(sessions)
    const printed = await activity.innerText()
    expect(html, `the server printed "${printed}"`).toContain(printed)
    expect(errors).toStrictEqual([])
  })
})

test("a user who does not exist answers 404 with the not-found page and its title", async ({ appPage, page }) => {
  await signInAsAdmin(page)

  const response = await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${crypto.randomUUID()}`)

  expect(response?.status()).toBe(HTTP.STATUS.NOT_FOUND)
  await expect(page).toHaveTitle(buildTitle({ locale: I18N.DEFAULT_LOCALE, title: notFoundMessages.metadata.title }))
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", SEO.ROBOTS.NOINDEX)
  await expect(page.getByRole("heading", { level: 1, name: notFoundMessages.title })).toBeVisible()
})

test("the users table keeps its filter, sorting and page in the address", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await expectViewInAddress({
    appPage,
    filter: (grid) => filterByOption({ column: headers.role, grid, option: usersMessages.filters.role.options[AUTH.ROLE.CUSTOMER] }),
    label: usersMessages.table.label,
    page,
    path: ROUTES.ADMIN.USERS.ALL,
    search: "licensee",
    sortedColumn: headers.user,
  })
})
