import {
  type APIRequestContext,
  type Browser,
  type BrowserContextOptions,
  type Page,
  type PlaywrightWorkerArgs,
  type Request,
  type Route,
} from "@playwright/test"
import { STACK_DEFAULTS } from "@saasyland/stack"
import { API_ENDPOINT } from "@saasyland/stack/api"
import assert from "node:assert/strict"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { DEFAULT_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { ROBOTS } from "~/src/modules/_core/constants/seo"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { buildTitle } from "~/src/lib/seo"
import { codeUnitOrder } from "~/src/lib/sort-order"

import { TEST_ADMIN, TEST_CUSTOMER, TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_BUNDLE } from "~/e2e/data/licenses"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, expireCookieCache, readSession, signInAsAdmin, signInThroughTheApi, test } from "~/e2e/fixtures/auth"
import { cardTitled } from "~/e2e/fixtures/cards"
import { CLI_ACTIVATION, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { filterByOption, gridOf } from "~/e2e/fixtures/data-grid"
import { type Device, FIREFOX_ON_WINDOWS, SAFARI_ON_IPHONE, expectSignedOut, openSignedInDevice } from "~/e2e/fixtures/devices"
import { expectPasswordChangedEmail, expectVerificationEmail } from "~/e2e/fixtures/emails"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { buyLicense, deliverPaidOrder } from "~/e2e/fixtures/license"
import { SERVER_FUNCTIONS, SERVER_FUNCTION_PATH, serverErrorCode } from "~/e2e/fixtures/server-functions"
import { confirmAfterSignIn } from "~/e2e/fixtures/sign-up"
import { turnOnTestTwoFactor } from "~/e2e/fixtures/two-factor"
import { type CreatedUser, banUser, chooseUserAction, createUser, userActions } from "~/e2e/fixtures/users"
import { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import authErrors from "~/messages/en-US/auth.errors.json" with { type: "json" }
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import statusLabels from "~/messages/en-US/components.custom.user-status-badge.json" with { type: "json" }
import notFoundMessages from "~/messages/en-US/errors.not-found.json" with { type: "json" }
import usersMessages from "~/messages/en-US/pages.admin.users.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { headers } = usersMessages.table

const NEW_PASSWORD = "AdminChosenPassword789!"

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
}): Promise<CreatedUser> => {
  const email = `managed.${crypto.randomUUID()}@example.test`
  await appPage.open("/admin/users/all")
  await page.getByRole("button", { exact: true, name: "Add user" }).click()
  const dialog = page.getByRole("dialog", { name: "Add user" })
  await dialog.getByRole("textbox", { name: "Name" }).fill(name)
  await dialog.getByRole("textbox", { name: "Email" }).fill(email)
  await dialog.getByLabel("Password").fill(TEST_PASSWORD)
  await dialog.getByRole("button", { exact: true, name: "Add user" }).click()
  await expect(page).toHaveURL(/\/admin\/users\/(?!all$)[^/]+$/u)
  await expect(page.getByRole("heading", { level: 2, name })).toBeVisible()

  const id = new URL(page.url()).pathname.split("/").at(-1) ?? ""
  if (id.length === 0) {
    throw new Error("The new user's profile has no id")
  }

  return { email, id }
}

const accountDetail = ({ label, page }: { readonly label: string; readonly page: Page }) =>
  cardTitled({ page, title: "Account" }).getByText(label, { exact: true }).locator("xpath=following-sibling::dd")

const openVerifiedDevice = async ({
  browser,
  contextOptions = {},
  email,
  request,
}: {
  readonly browser: Browser
  readonly contextOptions?: BrowserContextOptions
  readonly email: string
  readonly request: APIRequestContext
}): Promise<Device> => {
  const device = await openSignedInDevice({ browser, contextOptions, email })
  await confirmAfterSignIn({ authPage: device.authPage, email, page: device.page, request })
  await expect(device.page).toHaveURL(/\/app\/?$/u)

  return device
}

interface ServerCall {
  readonly body: Buffer | null
  readonly headers: Readonly<Record<string, string>>
  readonly method: string
  readonly url: string
}

const serverCallOf = (request: Request): ServerCall => ({
  body: request.postDataBuffer(),
  headers: Object.fromEntries(Object.entries(request.headers()).filter(([name]) => name !== "cookie")),
  method: request.method(),
  url: request.url(),
})

const carries = ({ marker, request }: { readonly marker: string; readonly request: Request }): boolean =>
  decodeURIComponent(request.url()).includes(marker) || (request.postData() ?? "").includes(marker)

const recordReads = async ({
  act,
  marker,
  page,
}: {
  readonly act: () => Promise<void>
  readonly marker: string
  readonly page: Page
}): Promise<ServerCall[]> => {
  const calls: ServerCall[] = []
  const record = (request: Request): void => {
    if (request.method() === "GET" && request.url().includes(SERVER_FUNCTION_PATH) && carries({ marker, request })) {
      calls.push(serverCallOf(request))
    }
  }
  page.on("request", record)
  await act()
  page.off("request", record)
  expect(calls.length, `a read that carries ${marker}`).toBeGreaterThan(0)

  return calls
}

const interceptMutation = async ({
  act,
  marker,
  page,
}: {
  readonly act: () => Promise<void>
  readonly marker: string
  readonly page: Page
}): Promise<ServerCall> => {
  const intercepted = Promise.withResolvers<ServerCall>()
  await page.route(SERVER_FUNCTIONS, async (route) => {
    if (route.request().method() !== "POST" || !carries({ marker, request: route.request() })) {
      await route.fallback()

      return
    }

    intercepted.resolve(serverCallOf(route.request()))
    await route.abort()
  })
  await act()
  const call = await intercepted.promise
  await page.unroute(SERVER_FUNCTIONS)

  return call
}

const expectRefusal = async ({
  code,
  origin,
  requester,
  serverCall: { body, headers: sent, method, url },
  who,
}: {
  readonly code: string
  readonly origin: string
  readonly requester: APIRequestContext
  readonly serverCall: ServerCall
  readonly who: string
}): Promise<void> => {
  const response = await requester.fetch(url, { headers: { ...sent, origin }, method, ...(body ? { data: body } : {}) })
  expect(response.ok()).toBe(true)
  expect(await serverErrorCode(response), `${method} ${url} ${who}`).toBe(code)
}

const verifiedRequest = async ({
  email,
  origin,
  playwright,
  request,
}: {
  readonly origin: string
  readonly email: string
  readonly playwright: PlaywrightWorkerArgs["playwright"]
  readonly request: APIRequestContext
}): Promise<APIRequestContext> => {
  const context = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { ...clientHeaders(), Origin: origin } })
  const unverified = await context.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`, {
    data: { email, password: TEST_PASSWORD },
  })
  expect(unverified.status()).toBe(HTTP_STATUS.FORBIDDEN)
  const link = await expectVerificationEmail({ recipient: email, request })
  const response = await context.get(link.toString())
  expect(response.ok()).toBe(true)

  return context
}

const REFUSED_PROBE = "Refused Probe"

interface Refusal {
  readonly attacker: CreatedUser
  readonly customer: APIRequestContext
  readonly origin: string
  readonly probe: CreatedUser
  readonly probeSession: APIRequestContext
  readonly visitor: APIRequestContext
}

const prepareRefusal = async ({
  origin,
  page,
  playwright,
  request,
}: {
  readonly origin: string
  readonly page: Page
  readonly playwright: PlaywrightWorkerArgs["playwright"]
  readonly request: APIRequestContext
}): Promise<Refusal> => {
  await page.setExtraHTTPHeaders(clientHeaders())
  await signInThroughTheApi({ email: TEST_ADMIN.email, origin, request: page.request })
  const [attacker, probe] = await Promise.all([
    createUser({ name: "Refused Customer", origin, request: page.request }),
    createUser({ name: REFUSED_PROBE, origin, request: page.request }),
  ])
  const [probeSession, customer, visitor] = await Promise.all([
    verifiedRequest({ email: probe.email, origin, playwright, request }),
    verifiedRequest({ email: attacker.email, origin, playwright, request }),
    playwright.request.newContext({ baseURL: origin }),
  ])

  return { attacker, customer, origin, probe, probeSession, visitor }
}

const expectRefused = async ({
  calls,
  refusal: { customer, origin, visitor },
}: {
  readonly calls: readonly ServerCall[]
  readonly refusal: Refusal
}): Promise<void> => {
  await Promise.all(
    calls.flatMap((call) => [
      expectRefusal({ code: ERROR_CODES.FORBIDDEN, origin, requester: customer, serverCall: call, who: "as a customer" }),
      expectRefusal({ code: ERROR_CODES.UNAUTHORIZED, origin, requester: visitor, serverCall: call, who: "signed out" }),
    ]),
  )
}

const expectSignedIn = async ({ email, session }: { readonly email: string; readonly session: APIRequestContext }): Promise<void> => {
  expect(await readSession(session)).toMatchObject({ user: { email } })
}

const disposeRefusal = async ({ customer, probeSession, visitor }: Refusal): Promise<void> => {
  await Promise.all([probeSession.dispose(), customer.dispose(), visitor.dispose()])
}

const reloadProfile = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const FIRST_PAGE_RANGE = gridMessages.pagination.range
  .replace("{from, number}", "1")
  .replace("{to, number}", String.raw`\d+`)
  .replace("{total, number}", String.raw`(?<total>\d+)`)
const PAGE_RANGE = new RegExp(`^${FIRST_PAGE_RANGE}$`, "u")

const usersTable = (page: Page) => page.getByRole("table", { name: usersMessages.table.label })

test("admin sorts the user table by name, selects a range of rows with Shift and then every row", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.USERS.ALL)

  const table = usersTable(page)
  const userHeader = table.getByRole("columnheader", { name: new RegExp(`^${headers.user}`, "u") })
  const sortByUser = table.getByRole("button", { exact: true, name: headers.user })
  const names = table.locator("tbody tr td:nth-child(2) a")
  await sortByUser.click()
  await expect(userHeader).toHaveAttribute("aria-sort", "ascending")
  await expect(table).toHaveAttribute("aria-busy", "false")
  const ascending = await names.allTextContents()
  expect(ascending.length).toBeGreaterThan(1)
  expect(ascending).toEqual(ascending.toSorted(codeUnitOrder))
  await sortByUser.click()
  await expect(userHeader).toHaveAttribute("aria-sort", "descending")
  await expect(table).toHaveAttribute("aria-busy", "false")
  const descending = await names.allTextContents()
  expect(descending).toEqual(descending.toSorted(codeUnitOrder).toReversed())
  const rowCheckboxes = table.getByRole("checkbox", { name: gridMessages.selection.selectRow })
  const rowCheckboxBoxes = table.locator('tbody [data-slot="checkbox"]')
  const checkedRows = table.getByRole("checkbox", { checked: true, name: gridMessages.selection.selectRow })
  const selectionRegion = page.getByRole("region", { name: gridMessages.selection.region })
  expect(descending.length).toBeGreaterThan(2)
  await rowCheckboxBoxes.nth(0).click()
  await rowCheckboxBoxes.nth(2).click({ modifiers: ["Shift"] })
  await expect(checkedRows).toHaveCount(3)
  await expect(rowCheckboxes.nth(1)).toBeChecked()
  await rowCheckboxes.nth(1).focus()
  await page.keyboard.press("Shift+Space")
  await expect(rowCheckboxes.nth(0)).toBeChecked()
  await expect(checkedRows).toHaveCount(1)
  await table.getByRole("checkbox", { name: gridMessages.selection.selectPage }).focus()
  await page.keyboard.press("Space")
  await expect(table.getByRole("checkbox", { name: gridMessages.selection.selectRow }).first()).toBeChecked()
  await expect(table.getByRole("checkbox", { name: gridMessages.selection.selectRow }).last()).toBeChecked()
  await expect(selectionRegion).toContainText(String(descending.length))
})

test("the admin finds users by name or email and filters them by role and status on the server", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.USERS.ALL)
  const grid = gridOf({ label: usersMessages.table.label, page })
  const rows = usersTable(page).locator("tbody tr")
  const search = page.getByRole("searchbox", { name: usersMessages.table.search })

  await search.fill(TEST_CUSTOMER.email)
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(TEST_CUSTOMER.name)
  await search.fill(TEST_CUSTOMER.name)
  await expect(rows.filter({ hasText: TEST_CUSTOMER.email })).toHaveCount(1)

  await filterByOption({ column: headers.status, grid, option: statusLabels.pending })
  await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()
  await page.getByRole("button", { name: gridMessages.filters.remove.replace("{column}", headers.status) }).click()
  await expect(rows).toHaveCount(1)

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
  const range = page.getByText(PAGE_RANGE)
  await expect(range).toBeVisible()
  const total = Number(PAGE_RANGE.exec(await range.innerText())?.groups?.["total"])
  expect(total).toBeGreaterThan(1)
  await expect(rows).toHaveCount(Math.min(total, DEFAULT_PAGE_SIZE))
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
  const account = cardTitled({ page, title: "Account" })
  await expect(account.getByText("Role", { exact: true }).locator("xpath=following-sibling::dd")).toHaveText("Customer")

  await userActions({ name: "Managed Customer", page }).click()
  await page.getByRole("menuitem", { name: "Edit user" }).click()
  const edit = page.getByRole("dialog", { name: "Edit user" })
  await edit.getByRole("textbox", { name: "Name" }).fill("Managed Admin")
  await edit.getByRole("button", { exact: true, name: "Save" }).click()
  await expect(page.getByRole("heading", { level: 2, name: "Managed Admin" })).toBeVisible()

  await userActions({ name: "Managed Admin", page }).click()
  await page.getByRole("menuitem", { name: "Change role" }).click()
  await page.getByRole("menuitemradio", { name: "Admin" }).click()
  await expect(account.getByText("Role", { exact: true }).locator("xpath=following-sibling::dd")).toHaveText("Admin")

  await userActions({ name: "Managed Admin", page }).click()
  await expect(page.getByRole("menuitem", { name: "Edit user" })).toBeVisible()
  await expect(page.getByRole("menuitem", { name: "Impersonate" })).toHaveCount(0)

  const promoted = await openSignedInDevice({ browser, email })
  await expect(promoted.page).toHaveURL(/\/auth\/verify-email\?.*unverified=true/u)
  await new AuthPage(promoted.page).waitForAppReady()
  const link = await expectVerificationEmail({ recipient: email, request })
  await promoted.page.goto(link.toString(), {
    waitUntil: APP_NAVIGATION_WAIT_UNTIL,
  })
  await expect(promoted.page).toHaveURL((url) => url.pathname === ROUTES.AUTH.TWO_FACTOR_SETUP)
  await turnOnTestTwoFactor({ email, request })
  await expireCookieCache(promoted.context)
  await promoted.page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(promoted.page).toHaveURL(/\/admin\/?$/u)
  await promoted.context.close()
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
    expect(await accessibilityViolations(page)).toEqual([])
  }

  await banner.getByRole("button", { name: "Stop impersonating" }).click()
  await expect(page).toHaveURL(new RegExp(`/admin/users/${id}$`, "u"))
  await expect(page.getByRole("heading", { level: 2, name: "Impersonated Customer" })).toBeVisible()
  await appPage.open("/app")
  await expect(page.getByRole("region", { exact: true, name: "Impersonation" })).toHaveCount(0)
})

test("stopping an impersonation waits for the session read in flight, and the admin stays signed in", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  const { id } = await addUser({ appPage, name: "Polled Customer", page })
  await chooseUserAction({ action: "Impersonate", name: "Polled Customer", page })
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()

  const inFlight = Promise.withResolvers<Route>()
  await page.route(
    SERVER_FUNCTIONS,
    (route) => {
      inFlight.resolve(route)
    },
    { times: 1 },
  )
  const read = await inFlight.promise
  const cookies = await page.context().cookies()
  const impersonationCookies = cookies.map(({ name, value }) => `${name}=${value}`).join("; ")
  const stops: Request[] = []
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes(SERVER_FUNCTION_PATH)) {
      stops.push(request)
    }
  })
  const stop = page.getByRole("region", { exact: true, name: "Impersonation" }).getByRole("button", { name: "Stop impersonating" })
  await stop.click()
  await expect(stop).toHaveAttribute("data-pending", "true")
  expect(stops).toEqual([])
  await read.fulfill({ response: await read.fetch({ headers: { ...(await read.request().allHeaders()), cookie: impersonationCookies } }) })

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

  const device = await openVerifiedDevice({ browser, email, request })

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
  await device.context.close()
})

test("revoking one of a user's sessions signs out that browser and keeps the others", async ({ appPage, browser, page, request }) => {
  await signInAsAdmin(page)
  const { email } = await addUser({ appPage, name: "Two Device Customer", page })
  const firefox = await openVerifiedDevice({ browser, contextOptions: { userAgent: FIREFOX_ON_WINDOWS }, email, request })
  const iphone = await openSignedInDevice({ browser, contextOptions: { userAgent: SAFARI_ON_IPHONE }, email })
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
  await firefox.context.close()
  await iphone.context.close()
})

test("banning a user ends their sessions and refuses their sign-in, and unbanning lets them sign in again", async ({
  appPage,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin(page)
  const { email } = await addUser({ appPage, name: "Banned Customer", page })
  const device = await openVerifiedDevice({ browser, email, request })

  await reloadProfile({ appPage, page })
  await userActions({ name: "Banned Customer", page }).click()
  await page.getByRole("menuitem", { name: "Ban user" }).click()
  await page.getByRole("alertdialog", { name: "Ban user?" }).getByRole("button", { name: "Ban user" }).click()
  await expect(page.getByText("User banned.")).toBeVisible()
  await expect(accountDetail({ label: "Status", page })).toHaveText("Banned")
  await expect(cardTitled({ page, title: "Sessions" }).getByText("No active sessions.")).toBeVisible()

  await expectSignedOut({ page: device.page, path: ROUTES.APP.INDEX })
  await device.authPage.submitSignIn({ email })
  await expect(device.page.getByText(authErrors.accountSuspended)).toBeVisible()
  await expect(device.page).toHaveURL(/\/auth\/sign-in/u)

  await userActions({ name: "Banned Customer", page }).click()
  await page.getByRole("menuitem", { name: "Unban user" }).click()
  await expect(page.getByText("User unbanned.")).toBeVisible()
  await expect(accountDetail({ label: "Status", page })).toHaveText("Active")

  await device.authPage.submitSignIn({ email })
  await expect(device.page).toHaveURL(/\/app\/?$/u)
  await device.context.close()
})

test("the admin sets a new password for a user, which signs them out everywhere and emails them, and only the new password signs them in", async ({
  appPage,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin(page)
  const { email } = await addUser({ appPage, name: "Reset Customer", page })
  const device = await openVerifiedDevice({ browser, email, request })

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
  await expect(device.page.getByText(authErrors.invalidEmailOrPassword)).toBeVisible()
  await device.authPage.submitSignIn({ email, password: NEW_PASSWORD })
  await expect(device.page).toHaveURL(/\/app\/?$/u)
  await device.context.close()
})

test("deleting a user removes them from the table, and their address can no longer sign in", async ({
  appPage,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin(page)
  const { email } = await addUser({ appPage, name: "Deleted Customer", page })
  const device = await openVerifiedDevice({ browser, email, request })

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
  await expect(device.page.getByText(authErrors.invalidEmailOrPassword)).toBeVisible()
  await device.context.close()
})

test("a customer and a signed-out visitor are refused the user list, a user's profile and adding a user, and nothing changes", async ({
  appPage,
  origin,
  page,
  playwright,
  request,
}) => {
  const refusal = await prepareRefusal({ origin, page, playwright, request })
  const { probe } = refusal
  const refusedEmail = `refused.${crypto.randomUUID()}@example.test`

  await appPage.open(ROUTES.ADMIN.USERS.ALL)
  const list = await recordReads({
    act: async () => {
      await page.getByRole("searchbox", { name: usersMessages.table.search }).fill(probe.email)
      await expect(usersTable(page).locator("tbody tr")).toHaveCount(1)
    },

    marker: probe.email,
    page,
  })
  const create = await interceptMutation({
    act: async () => {
      await page.getByRole("button", { exact: true, name: "Add user" }).click()
      const dialog = page.getByRole("dialog", { name: "Add user" })
      await dialog.getByRole("textbox", { name: "Name" }).fill("Refused Newcomer")
      await dialog.getByRole("textbox", { name: "Email" }).fill(refusedEmail)
      await dialog.getByLabel("Password").fill(TEST_PASSWORD)
      await dialog.getByRole("button", { exact: true, name: "Add user" }).click()
      await page.keyboard.press("Escape")
      await expect(dialog).toHaveCount(0)
    },

    marker: refusedEmail,
    page,
  })
  const read = await recordReads({
    act: async () => {
      await usersTable(page).getByRole("link", { name: REFUSED_PROBE }).click()
      await expect(page).toHaveURL(new RegExp(`/admin/users/${probe.id}$`, "u"))
      await appPage.waitForAppReady()
      await expect(cardTitled({ page, title: "Sessions" }).getByRole("listitem")).toHaveCount(1)
    },

    marker: probe.id,
    page,
  })

  await expectRefused({ calls: [...list, ...read, create], refusal })

  await appPage.open(ROUTES.ADMIN.USERS.ALL)
  await page.getByRole("searchbox", { name: usersMessages.table.search }).fill(refusedEmail)
  await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()
  await disposeRefusal(refusal)
})

test("a customer and a signed-out visitor are refused editing a user, changing their role, banning, unbanning and resetting their password, and nothing changes", async ({
  appPage,
  origin,
  page,
  playwright,
  request,
}) => {
  const refusal = await prepareRefusal({ origin, page, playwright, request })
  const { probe, probeSession, visitor } = refusal
  const banned = await createUser({ name: "Refused Banned Customer", origin, request: page.request })
  await banUser({ origin, request: page.request, userId: banned.id })

  await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${probe.id}`)
  const update = await interceptMutation({
    act: async () => {
      await chooseUserAction({ action: "Edit user", name: REFUSED_PROBE, page })
      const edit = page.getByRole("dialog", { name: "Edit user" })
      await edit.getByRole("textbox", { name: "Name" }).fill("Renamed Probe")
      await edit.getByRole("button", { exact: true, name: "Save" }).click()
      await page.keyboard.press("Escape")
      await expect(edit).toHaveCount(0)
    },

    marker: probe.id,
    page,
  })
  const role = await interceptMutation({
    act: async () => {
      await userActions({ name: REFUSED_PROBE, page }).click()
      await page.getByRole("menuitem", { name: "Change role" }).click()
      await page.getByRole("menuitemradio", { name: "Admin" }).click()
    },

    marker: probe.id,
    page,
  })
  const ban = await interceptMutation({
    act: async () => {
      await chooseUserAction({ action: "Ban user", name: REFUSED_PROBE, page })
      const confirm = page.getByRole("alertdialog", { name: "Ban user?" })
      await confirm.getByRole("button", { name: "Ban user" }).click()
      await expect(confirm).toHaveCount(0)
    },

    marker: probe.id,
    page,
  })
  const password = await interceptMutation({
    act: async () => {
      await chooseUserAction({ action: "Reset password", name: REFUSED_PROBE, page })
      const dialog = page.getByRole("dialog", { name: "Reset password" })
      await dialog.getByLabel("New password").fill(NEW_PASSWORD)
      await dialog.getByRole("button", { name: "Reset password" }).click()
      await page.keyboard.press("Escape")
      await expect(dialog).toHaveCount(0)
    },

    marker: probe.id,
    page,
  })
  await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${banned.id}`)
  const unban = await interceptMutation({
    act: async () => {
      await chooseUserAction({ action: "Unban user", name: "Refused Banned Customer", page })
    },

    marker: banned.id,
    page,
  })

  await expectRefused({ calls: [update, role, ban, unban, password], refusal })

  await reloadProfile({ appPage, page })
  await expect(accountDetail({ label: "Status", page })).toHaveText("Banned")
  await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${probe.id}`)
  await expect(page.getByRole("heading", { level: 2, name: REFUSED_PROBE })).toBeVisible()
  await expect(accountDetail({ label: "Role", page })).toHaveText("Customer")
  await expect(accountDetail({ label: "Status", page })).toHaveText("Active")
  await expectSignedIn({ email: probe.email, session: probeSession })
  const signIn = await visitor.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`, {
    data: { email: probe.email, password: TEST_PASSWORD },
    headers: { ...clientHeaders(), Origin: origin },
  })
  expect(signIn.ok()).toBe(true)
  await disposeRefusal(refusal)
})

test("a customer and a signed-out visitor are refused impersonating a user, revoking their sessions and deleting them, and nothing changes", async ({
  appPage,
  origin,
  page,
  playwright,
  request,
}) => {
  const refusal = await prepareRefusal({ origin, page, playwright, request })
  const { attacker, customer, probe, probeSession } = refusal

  await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${probe.id}`)
  const impersonate = await interceptMutation({
    act: async () => {
      await chooseUserAction({ action: "Impersonate", name: REFUSED_PROBE, page })
    },

    marker: probe.id,
    page,
  })
  const sessions = cardTitled({ page, title: "Sessions" })
  const revokeSession = await interceptMutation({
    act: async () => {
      await sessions.getByRole("button", { exact: true, name: "Revoke" }).click()
    },

    marker: "sessionId",
    page,
  })
  const revokeSessions = await interceptMutation({
    act: async () => {
      await sessions.getByRole("button", { name: "Revoke all" }).click()
      const confirm = page.getByRole("alertdialog", { name: usersMessages.profile.sessions.revokeAllDialog.title })
      await confirm.getByRole("button", { name: "Revoke all" }).click()
      await expect(confirm).toHaveCount(0)
    },

    marker: probe.id,
    page,
  })
  const remove = await interceptMutation({
    act: async () => {
      await chooseUserAction({ action: "Delete user", name: REFUSED_PROBE, page })
      const confirm = page.getByRole("alertdialog", { name: "Delete user?" })
      await confirm.getByRole("button", { name: "Delete user" }).click()
      await expect(confirm).toHaveCount(0)
    },

    marker: probe.id,
    page,
  })

  await expectRefused({ calls: [impersonate, revokeSession, revokeSessions, remove], refusal })

  await reloadProfile({ appPage, page })
  await expect(page.getByRole("heading", { level: 2, name: REFUSED_PROBE })).toBeVisible()
  await expect(cardTitled({ page, title: "Sessions" }).getByRole("listitem")).toHaveCount(1)
  await expectSignedIn({ email: probe.email, session: probeSession })
  await expectSignedIn({ email: attacker.email, session: customer })
  await disposeRefusal(refusal)
})

test("admin reads a buyer's licence, consent, first uses and refund terms on the profile", async ({ appPage, page, request }, testInfo) => {
  await signInAsAdmin(page)
  const { id } = await addUser({ appPage, name: "Licensed Buyer", page })
  const licence = cardTitled({ page, title: "Licence" })
  const detail = (label: string) => licence.getByText(label, { exact: true }).locator("xpath=following-sibling::dd")
  await expect(licence.getByText("This account has not bought a licence.")).toBeVisible()

  await deliverPaidOrder({ order: { tier: LICENSE_TIER.COMPLETE, userId: id, withdrawalConsent: true }, request })
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()

  await expect(detail("Tier")).toHaveText("Complete")
  await expect(detail("Status")).toHaveText("Active")
  await expect(detail("Consent to immediate delivery")).toHaveText(/^Given on /u)
  await expect(detail("First activation")).toHaveText("Never")
  await expect(detail("First template download")).toHaveText("Never")
  await expect(detail("First paid lesson opened")).toHaveText("Never")
  await expect(detail("Refund")).toHaveText(
    /^Refundable until .+\. The buyer consented to immediate delivery, the CLI has not downloaded templates with this licence, and no paid lesson has been opened yet\.$/u,
  )
  for (const colorScheme of COLOR_SCHEMES) {
    await page.emulateMedia({ colorScheme })
    expect(await accessibilityViolations(page)).toEqual([])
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
  const licence = cardTitled({ page, title: "Licence" })
  const detail = (label: string) => licence.getByText(label, { exact: true }).locator("xpath=following-sibling::dd")
  const { key } = await buyLicense({ purchase: { tier: LICENSE_TIER.CORE, userId: id }, request })
  const connection = await machineConnection({ key, origin })

  const activation = await sendToApi({ connection, endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION })
  assert.ok(activation.success)
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(detail("First activation")).not.toHaveText("Never")
  await expect(detail("First template download")).toHaveText("Never")
  await expect(detail("Refund")).toHaveText(/^Refundable until /u)

  const bundle = await sendToApi({
    connection,
    endpoint: API_ENDPOINT.BUNDLE,
    input: { body: { answers: STACK_DEFAULTS, version: TEST_BUNDLE.version }, params: { activationId: activation.data.activationId } },
  })
  expect(bundle.success).toBe(true)
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const text = await detail("First template download").innerText()
  const downloadedOn = text.trim()
  expect(downloadedOn).not.toBe("Never")
  await expect(detail("Refund")).toHaveText(
    `Not refundable. The buyer consented to immediate delivery, and the CLI downloaded templates with this licence on ${downloadedOn}.`,
  )
})

test.describe("a browser whose clock and time zone are not the server's", () => {
  test.use({ timezoneId: BROWSER_TIMEZONE })

  test("hydrates the dashboard and a user's sessions as the server printed them", async ({ appPage, page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.clock.setSystemTime(BROWSER_TIME)
    await signInAsAdmin(page)
    await appPage.open("/admin")

    const response = await page.goto(`/admin/users/${TEST_ADMIN.id}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const html = (await response?.text()) ?? ""
    await appPage.waitForAppReady()
    const sessions = cardTitled({ page, title: "Sessions" })
    const activity = sessions.getByRole("listitem").first().locator("p").last()
    await waitForHydration(sessions)
    const printed = await activity.innerText()
    expect(html, `the server printed "${printed}"`).toContain(printed)
    expect(errors).toEqual([])
  })
})

test("a user who does not exist answers 404 with the not-found page and its title", async ({ appPage, page }) => {
  await signInAsAdmin(page)

  const response = await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${crypto.randomUUID()}`)

  expect(response?.status()).toBe(HTTP_STATUS.NOT_FOUND)
  await expect(page).toHaveTitle(buildTitle({ locale: I18N.DEFAULT_LOCALE, title: notFoundMessages.metadata.title }))
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", ROBOTS.NOINDEX)
  await expect(page.getByRole("heading", { level: 1, name: notFoundMessages.title })).toBeVisible()
})
