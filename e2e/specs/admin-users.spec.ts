import assert from "node:assert/strict"

import type { APIRequestContext, Browser, BrowserContext, Page, PlaywrightWorkerArgs, Request, Route } from "@playwright/test"
import { STACK_DEFAULTS } from "@saasyland/stack"
import { API_ENDPOINT } from "@saasyland/stack/api"
import * as zod from "zod"

import { LOCAL_SERVER_ORIGIN } from "~/src/platform/local-server"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { HTTP_STATUS, IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { DEFAULT_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { buildTitle } from "~/src/lib/seo"
import { ROBOTS } from "~/src/modules/_core/constants/seo"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_BUNDLE } from "~/e2e/data/licenses"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { expect, expireCookieCache, test } from "~/e2e/fixtures/auth"
import { expectPasswordChangedEmail, expectVerificationEmail } from "~/e2e/fixtures/emails"
import { CLI_ACTIVATION, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { filterDialog } from "~/e2e/fixtures/data-grid"
import { buyLicense, deliverPaidOrder } from "~/e2e/fixtures/license"
import { signInThroughTheApi, turnOnTestTwoFactor } from "~/e2e/fixtures/two-factor"
import { AuthPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage, RENDERED_LOCATION_KEY, recordRenderedLocations } from "~/e2e/pages/base-page"
import authErrors from "~/messages/en-US/auth.errors.json" with { type: "json" }
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import notFoundMessages from "~/messages/en-US/errors.not-found.json" with { type: "json" }
import usersMessages from "~/messages/en-US/pages.admin.users.json" with { type: "json" }
import { ownAddress } from "~/e2e/fixtures/address"

const [admin, customer] = TEST_ACCOUNTS
const { headers } = usersMessages.table

const NEW_PASSWORD = "AdminChosenPassword789!"
const FIREFOX_ON_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0"
const SAFARI_ON_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1"

const BROWSER_TIMEZONE = "America/Los_Angeles"
const BROWSER_TIME = new Date("2026-11-16T00:05:00Z")

const signInAsAdmin = async ({ appPage, authPage, page }: { appPage: BasePage; authPage: AuthPage; page: Page }): Promise<void> => {
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await appPage.waitForAppReady()
}

const addUser = async ({
  appPage,
  name,
  page,
}: {
  readonly appPage: BasePage
  readonly name: string
  readonly page: Page
}): Promise<{ email: string; id: string }> => {
  const email = `managed.${crypto.randomUUID()}@example.test`
  await page.goto("/admin/users/all", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("button", { name: "Add user", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Add user" })
  await dialog.getByRole("textbox", { name: "Name" }).fill(name)
  await dialog.getByRole("textbox", { name: "Email" }).fill(email)
  await dialog.getByLabel("Password").fill(TEST_PASSWORD)
  await dialog.getByRole("button", { name: "Add user", exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/users\/(?!all$)[^/]+$/u)
  await expect(page.getByRole("heading", { level: 2, name })).toBeVisible()
  const id = new URL(page.url()).pathname.split("/").at(-1)
  if (id === undefined) throw new Error("The new user's profile has no id")
  return { email, id }
}

interface Device {
  readonly context: BrowserContext
  readonly page: Page
}

interface Browsers {
  readonly baseURL: string | undefined
  readonly browser: Browser
}

const clientHeaders = (): Record<string, string> => ({ [IP_ADDRESS_HEADER]: ownAddress() })

const createdUserSchema = zod.object({ user: zod.object({ id: zod.string() }) })

const createUserAsAdmin = async ({ name, origin, page }: { readonly name: string; readonly origin: string; readonly page: Page }): Promise<{ email: string; id: string }> => {
  const email = `managed.${crypto.randomUUID()}@example.test`
  const response = await page.request.post("/api/auth/admin/create-user", {
    data: { email, name, password: TEST_PASSWORD, role: ROLE_CODES.CUSTOMER },
    headers: { ...clientHeaders(), Origin: origin },
  })
  expect(response.ok()).toBe(true)
  return { email, id: createdUserSchema.parse(await response.json()).user.id }
}

const card = ({ page, title }: { readonly page: Page; readonly title: string }) =>
  page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { exact: true, level: 2, name: title }) })

const accountDetail = ({ label, page }: { readonly label: string; readonly page: Page }) => card({ page, title: "Account" }).getByText(label, { exact: true }).locator("xpath=following-sibling::dd")

const signInWith = async ({ email, page, password = TEST_PASSWORD }: { readonly email: string; readonly page: Page; readonly password?: string }): Promise<void> => {
  const authPage = new AuthPage(page)
  await page.setExtraHTTPHeaders(clientHeaders())
  await authPage.gotoSignIn()
  await authPage.emailField().fill(email)
  await authPage.passwordField().fill(password)
  await authPage.signInSubmitButton().click()
}

const openDevice = async ({ browsers: { baseURL, browser }, email, userAgent }: { readonly browsers: Browsers; readonly email: string; readonly userAgent?: string | undefined }): Promise<Device> => {
  const context = await browser.newContext({ ...(baseURL === undefined ? {} : { baseURL }), ...(userAgent === undefined ? {} : { userAgent }) })
  await context.addInitScript(recordRenderedLocations, RENDERED_LOCATION_KEY)
  const page = await context.newPage()
  await signInWith({ page, email })
  return { context, page }
}

const openVerifiedDevice = async ({ browsers, email, request, userAgent }: { readonly browsers: Browsers; readonly email: string; readonly request: APIRequestContext; readonly userAgent?: string }): Promise<Device> => {
  const device = await openDevice({ browsers, email, userAgent })
  await expect(device.page).toHaveURL(/\/auth\/verify-email\?.*unverified=true/u)
  await new AuthPage(device.page).waitForAppReady()
  await device.page.goto((await expectVerificationEmail({ request, recipient: email })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(device.page).toHaveURL(/\/app\/?$/u)
  return device
}

const expectSignedOut = async (page: Page): Promise<void> => {
  await expireCookieCache(page.context())
  await page.goto("/app", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(/\/auth\/sign-in/u)
}

const SERVER_FUNCTION = "**/_serverFn/**"
const SERVER_FUNCTION_PATH = "/_serverFn/"

interface ServerCall {
  readonly body: Buffer | null
  readonly headers: Readonly<Record<string, string>>
  readonly method: string
  readonly url: string
}

const serverErrorSchema = zod.object({
  p: zod.object({ v: zod.tuple([zod.object({ s: zod.object({ message: zod.object({ s: zod.string() }) }) })]) }),
})

const serverCallOf = (request: Request): ServerCall => ({
  body: request.postDataBuffer(),
  headers: Object.fromEntries(Object.entries(request.headers()).filter(([name]) => name !== "cookie")),
  method: request.method(),
  url: request.url(),
})

const carries = ({ marker, request }: { readonly marker: string; readonly request: Request }): boolean =>
  decodeURIComponent(request.url()).includes(marker) || (request.postData() ?? "").includes(marker)

const recordReads = async ({ act, marker, page }: { readonly act: () => Promise<void>; readonly marker: string; readonly page: Page }): Promise<ServerCall[]> => {
  const calls: ServerCall[] = []
  const record = (request: Request): void => {
    if (request.method() === "GET" && request.url().includes(SERVER_FUNCTION_PATH) && carries({ request, marker })) {
      calls.push(serverCallOf(request))
    }
  }
  page.on("request", record)
  await act()
  page.off("request", record)
  expect(calls.length, `a read that carries ${marker}`).toBeGreaterThan(0)
  return calls
}

const interceptMutation = async ({ act, marker, page }: { readonly act: () => Promise<void>; readonly marker: string; readonly page: Page }): Promise<ServerCall> => {
  const intercepted = Promise.withResolvers<ServerCall>()
  await page.route(SERVER_FUNCTION, async (route) => {
    if (route.request().method() !== "POST" || !carries({ request: route.request(), marker })) {
      await route.fallback()
      return
    }
    intercepted.resolve(serverCallOf(route.request()))
    await route.abort()
  })
  await act()
  const call = await intercepted.promise
  await page.unroute(SERVER_FUNCTION)
  return call
}

const expectRefusal = async ({
  code,
  origin,
  requester,
  serverCall: { body, headers, method, url },
  who,
}: {
  readonly code: string
  readonly origin: string
  readonly requester: APIRequestContext
  readonly serverCall: ServerCall
  readonly who: string
}): Promise<void> => {
  const response = await requester.fetch(url, { headers: { ...headers, origin }, method, ...(body === null ? {} : { data: body }) })
  expect(response.ok()).toBe(true)
  expect(serverErrorSchema.safeParse(await response.json()).data?.p.v[0].s.message.s, `${method} ${url} ${who}`).toBe(code)
}

const verifiedRequest = async ({
  baseURL,
  email,
  playwright,
  request,
}: {
  readonly baseURL: string | undefined
  readonly email: string
  readonly playwright: PlaywrightWorkerArgs["playwright"]
  readonly request: APIRequestContext
}): Promise<APIRequestContext> => {
  const origin = baseURL ?? LOCAL_SERVER_ORIGIN
  const context = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { ...clientHeaders(), Origin: origin } })
  const unverified = await context.post("/api/auth/sign-in/email", { data: { email, password: TEST_PASSWORD } })
  expect(unverified.status()).toBe(HTTP_STATUS.FORBIDDEN)
  expect((await context.get((await expectVerificationEmail({ request, recipient: email })).toString())).ok()).toBe(true)
  return context
}

const REFUSED_PROBE = "Refused Probe"

interface Refusal {
  readonly attacker: { readonly email: string; readonly id: string }
  readonly customer: APIRequestContext
  readonly origin: string
  readonly probe: { readonly email: string; readonly id: string }
  readonly probeSession: APIRequestContext
  readonly visitor: APIRequestContext
}

const prepareRefusal = async ({
  baseURL,
  page,
  playwright,
  request,
}: {
  baseURL: string | undefined
  page: Page
  playwright: PlaywrightWorkerArgs["playwright"]
  request: APIRequestContext
}): Promise<Refusal> => {
  const origin = baseURL ?? LOCAL_SERVER_ORIGIN
  await page.setExtraHTTPHeaders(clientHeaders())
  await signInThroughTheApi({ request: page.request, origin, email: admin.email })
  const [attacker, probe] = await Promise.all([createUserAsAdmin({ page, origin, name: "Refused Customer" }), createUserAsAdmin({ page, origin, name: REFUSED_PROBE })])
  const [probeSession, customer, visitor] = await Promise.all([
    verifiedRequest({ baseURL, email: probe.email, playwright, request }),
    verifiedRequest({ baseURL, email: attacker.email, playwright, request }),
    playwright.request.newContext({ baseURL: origin }),
  ])
  return { attacker, customer, origin, probe, probeSession, visitor }
}

const expectRefused = async ({ calls, refusal: { customer, origin, visitor } }: { readonly calls: readonly ServerCall[]; readonly refusal: Refusal }): Promise<void> => {
  await Promise.all(
    calls.flatMap((call) => [
      expectRefusal({ code: ERROR_CODES.FORBIDDEN, origin, requester: customer, serverCall: call, who: "as a customer" }),
      expectRefusal({ code: ERROR_CODES.UNAUTHORIZED, origin, requester: visitor, serverCall: call, who: "signed out" }),
    ]),
  )
}

const expectSignedIn = async ({ email, session }: { readonly email: string; readonly session: APIRequestContext }): Promise<void> => {
  expect(await (await session.get("/api/auth/get-session")).json()).toMatchObject({ user: { email } })
}

const disposeRefusal = async ({ customer, probeSession, visitor }: Refusal): Promise<void> => {
  await Promise.all([probeSession.dispose(), customer.dispose(), visitor.dispose()])
}

const openProfile = async ({ appPage, id, page }: { readonly appPage: BasePage; readonly id: string; readonly page: Page }): Promise<void> => {
  await page.goto(`/admin/users/${id}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const chooseUserAction = async ({ action, name, page }: { readonly action: string; readonly name: string; readonly page: Page }): Promise<void> => {
  await userActions({ page, name }).click()
  await page.getByRole("menuitem", { name: action }).click()
}

const reloadProfile = async ({ appPage, page }: { appPage: BasePage; page: Page }): Promise<void> => {
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const userActions = ({ name, page }: { readonly name: string; readonly page: Page }) => page.getByRole("button", { name: `Actions for ${name}`, exact: true })

const PAGE_RANGE = new RegExp(
  `^${gridMessages.pagination.range.replace("{from, number}", "1").replace("{to, number}", "\\d+").replace("{total, number}", "(?<total>\\d+)")}$`,
  "u",
)

const usersTable = (page: Page) => page.getByRole("table", { name: usersMessages.table.label })

const gotoUsers = async ({ appPage, page }: { appPage: BasePage; page: Page }): Promise<void> => {
  await page.goto("/admin/users/all", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const filterBy = async ({ column, option, page }: { readonly column: string; readonly option: string; readonly page: Page }): Promise<void> => {
  await page.getByRole("button", { name: new RegExp(`^${gridMessages.filters.filter}`, "u") }).click()
  const dialog = filterDialog(page)
  await dialog.getByRole("option", { name: new RegExp(`^${column}`, "u") }).click()
  await dialog.getByRole("option", { exact: true, name: option }).click()
  await page.keyboard.press("Escape")
  await expect(dialog).toHaveCount(0)
}

test("admin sorts the user table by name, selects a range of rows with Shift and then every row", async ({ appPage, authPage, page }) => {
  await signInAsAdmin({ appPage, authPage, page })
  await gotoUsers({ appPage, page })

  const table = usersTable(page)
  const userHeader = table.getByRole("columnheader", { name: new RegExp(`^${headers.user}`, "u") })
  const sortByUser = table.getByRole("button", { exact: true, name: headers.user })
  const names = table.locator("tbody tr td:nth-child(2) a")
  await sortByUser.click()
  await expect(userHeader).toHaveAttribute("aria-sort", "ascending")
  await expect(table).toHaveAttribute("aria-busy", "false")
  const ascending = await names.allTextContents()
  expect(ascending.length).toBeGreaterThan(1)
  expect(ascending).toEqual(ascending.toSorted())
  await sortByUser.click()
  await expect(userHeader).toHaveAttribute("aria-sort", "descending")
  await expect(table).toHaveAttribute("aria-busy", "false")
  const descending = await names.allTextContents()
  expect(descending).toEqual(descending.toSorted().toReversed())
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

test("the admin finds users by name or email and filters them by role and status on the server", async ({ appPage, authPage, page }) => {
  await signInAsAdmin({ appPage, authPage, page })
  await gotoUsers({ appPage, page })
  const rows = usersTable(page).locator("tbody tr")
  const search = page.getByRole("searchbox", { name: usersMessages.table.search })

  await search.fill(customer.email)
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(customer.name)
  await search.fill(customer.name)
  await expect(rows.filter({ hasText: customer.email })).toHaveCount(1)

  await filterBy({ page, column: headers.status, option: usersMessages.filters.status.options.pending })
  await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()
  await page.getByRole("button", { name: gridMessages.filters.remove.replace("{column}", headers.status) }).click()
  await expect(rows).toHaveCount(1)

  await search.fill(admin.email)
  await filterBy({ page, column: headers.role, option: usersMessages.filters.role.options.admin })
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(admin.name)
  await search.fill(customer.email)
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

test("the admin hides and shows the users' columns, keeps the layout after a reload and resets it", async ({ appPage, authPage, page }) => {
  await signInAsAdmin({ appPage, authPage, page })
  await gotoUsers({ appPage, page })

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
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin({ appPage, authPage, page })
  const { email } = await addUser({ appPage, name: "Managed Customer", page })
  const account = page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { name: "Account" }) })
  await expect(account.getByText("Role", { exact: true }).locator("xpath=following-sibling::dd")).toHaveText("Customer")

  await userActions({ page, name: "Managed Customer" }).click()
  await page.getByRole("menuitem", { name: "Edit user" }).click()
  const edit = page.getByRole("dialog", { name: "Edit user" })
  await edit.getByRole("textbox", { name: "Name" }).fill("Managed Admin")
  await edit.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByRole("heading", { level: 2, name: "Managed Admin" })).toBeVisible()

  await userActions({ page, name: "Managed Admin" }).click()
  await page.getByRole("menuitem", { name: "Change role" }).click()
  await page.getByRole("menuitemradio", { name: "Admin" }).click()
  await expect(account.getByText("Role", { exact: true }).locator("xpath=following-sibling::dd")).toHaveText("Admin")

  await userActions({ page, name: "Managed Admin" }).click()
  await expect(page.getByRole("menuitem", { name: "Edit user" })).toBeVisible()
  await expect(page.getByRole("menuitem", { name: "Impersonate" })).toHaveCount(0)

  const promoted = await openDevice({ browsers: { baseURL, browser }, email })
  await expect(promoted.page).toHaveURL(/\/auth\/verify-email\?.*unverified=true/u)
  await new AuthPage(promoted.page).waitForAppReady()
  await promoted.page.goto((await expectVerificationEmail({ request, recipient: email })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(promoted.page).toHaveURL((url) => url.pathname === ROUTES.AUTH.TWO_FACTOR_SETUP)
  await turnOnTestTwoFactor({ request, email })
  await expireCookieCache(promoted.context)
  await promoted.page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(promoted.page).toHaveURL(/\/admin\/?$/u)
  await promoted.context.close()
})

test("admin impersonates a customer and stops impersonating", async ({ appPage, authPage, page }) => {
  await signInAsAdmin({ appPage, authPage, page })
  const { email, id } = await addUser({ appPage, name: "Impersonated Customer", page })

  await userActions({ page, name: "Impersonated Customer" }).click()
  await page.getByRole("menuitem", { name: "Impersonate" }).click()
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()
  const banner = page.getByRole("region", { name: "Impersonation", exact: true })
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
  await page.goto("/app", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(page.getByRole("region", { name: "Impersonation", exact: true })).toHaveCount(0)
})

test("stopping an impersonation waits for the session read in flight, and the admin stays signed in", async ({
  appPage,
  authPage,
  page,
}) => {
  await signInAsAdmin({ appPage, authPage, page })
  const { id } = await addUser({ appPage, name: "Polled Customer", page })
  await chooseUserAction({ page, name: "Polled Customer", action: "Impersonate" })
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()

  const inFlight = Promise.withResolvers<Route>()
  await page.route(
    SERVER_FUNCTION,
    (route) => {
      inFlight.resolve(route)
    },
    { times: 1 },
  )
  const read = await inFlight.promise
  const impersonationCookies = (await page.context().cookies()).map(({ name, value }) => `${name}=${value}`).join("; ")
  const stops: Request[] = []
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes(SERVER_FUNCTION_PATH)) {
      stops.push(request)
    }
  })
  const stop = page.getByRole("region", { name: "Impersonation", exact: true }).getByRole("button", { name: "Stop impersonating" })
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
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin({ appPage, authPage, page })
  const { email, id } = await addUser({ appPage, name: "Signed In Customer", page })
  await expect(page.getByText("No active sessions.")).toBeVisible()

  const customerContext = await browser.newContext(baseURL === undefined ? {} : { baseURL })
  await customerContext.addInitScript(recordRenderedLocations, RENDERED_LOCATION_KEY)
  const customerPage = await customerContext.newPage()
  const customerAuth = new AuthPage(customerPage)
  await customerAuth.signIn(email)
  await expect(customerPage).toHaveURL(/\/auth\/verify-email\?.*unverified=true/u)
  await customerAuth.waitForAppReady()
  await customerPage.goto((await expectVerificationEmail({ request, recipient: email })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(customerPage).toHaveURL(/\/app\/?$/u)

  await page.goto(`/admin/users/${id}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const sessions = page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { name: "Sessions" }) })
  await expect(sessions.getByRole("listitem")).toHaveCount(1)
  await sessions.getByRole("button", { name: "Revoke all" }).click()
  await page
    .getByRole("alertdialog", { name: usersMessages.profile.sessions.revokeAllDialog.title })
    .getByRole("button", { name: "Revoke all" })
    .click()
  await expect(sessions.getByText("No active sessions.")).toBeVisible()

  await expireCookieCache(customerContext)
  await customerPage.goto("/app", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(customerPage).toHaveURL(/\/auth\/sign-in/u)
  await customerContext.close()
})

test("revoking one of a user's sessions signs out that browser and keeps the others", async ({
  appPage,
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin({ appPage, authPage, page })
  const { email } = await addUser({ appPage, name: "Two Device Customer", page })
  const firefox = await openVerifiedDevice({ browsers: { baseURL, browser }, request, email, userAgent: FIREFOX_ON_WINDOWS })
  const iphone = await openDevice({ browsers: { baseURL, browser }, email, userAgent: SAFARI_ON_IPHONE })
  await expect(iphone.page).toHaveURL(/\/app\/?$/u)

  await reloadProfile({ appPage, page })
  const sessions = card({ page, title: "Sessions" }).getByRole("listitem")
  await expect(sessions).toHaveCount(2)
  await sessions.filter({ hasText: "Firefox on Windows" }).getByRole("button", { exact: true, name: "Revoke" }).click()
  await expect(page.getByText("Session revoked.")).toBeVisible()
  await expect(sessions).toHaveCount(1)
  await expect(sessions.filter({ hasText: "Firefox on Windows" })).toHaveCount(0)

  await expectSignedOut(firefox.page)
  await iphone.page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(iphone.page).toHaveURL(/\/app\/?$/u)
  await firefox.context.close()
  await iphone.context.close()
})

test("banning a user ends their sessions and refuses their sign-in, and unbanning lets them sign in again", async ({
  appPage,
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin({ appPage, authPage, page })
  const { email } = await addUser({ appPage, name: "Banned Customer", page })
  const device = await openVerifiedDevice({ browsers: { baseURL, browser }, request, email })

  await reloadProfile({ appPage, page })
  await userActions({ page, name: "Banned Customer" }).click()
  await page.getByRole("menuitem", { name: "Ban user" }).click()
  await page.getByRole("alertdialog", { name: "Ban user?" }).getByRole("button", { name: "Ban user" }).click()
  await expect(page.getByText("User banned.")).toBeVisible()
  await expect(accountDetail({ page, label: "Status" })).toHaveText("Banned")
  await expect(card({ page, title: "Sessions" }).getByText("No active sessions.")).toBeVisible()

  await expectSignedOut(device.page)
  await signInWith({ page: device.page, email })
  await expect(device.page.getByText(authErrors.accountSuspended)).toBeVisible()
  await expect(device.page).toHaveURL(/\/auth\/sign-in/u)

  await userActions({ page, name: "Banned Customer" }).click()
  await page.getByRole("menuitem", { name: "Unban user" }).click()
  await expect(page.getByText("User unbanned.")).toBeVisible()
  await expect(accountDetail({ page, label: "Status" })).toHaveText("Active")

  await signInWith({ page: device.page, email })
  await expect(device.page).toHaveURL(/\/app\/?$/u)
  await device.context.close()
})

test("the admin sets a new password for a user, which signs them out everywhere and emails them, and only the new password signs them in", async ({
  appPage,
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin({ appPage, authPage, page })
  const { email } = await addUser({ appPage, name: "Reset Customer", page })
  const device = await openVerifiedDevice({ browsers: { baseURL, browser }, request, email })

  await userActions({ page, name: "Reset Customer" }).click()
  await page.getByRole("menuitem", { name: "Reset password" }).click()
  const dialog = page.getByRole("dialog", { name: "Reset password" })
  await dialog.getByLabel("New password").fill(NEW_PASSWORD)
  await dialog.getByRole("button", { name: "Reset password" }).click()
  await expect(page.getByText("Password reset successfully.")).toBeVisible()
  await expect(dialog).toHaveCount(0)

  await expectPasswordChangedEmail({ request, recipient: email })
  await expectSignedOut(device.page)
  await signInWith({ page: device.page, email })
  await expect(device.page.getByText(authErrors.invalidEmailOrPassword)).toBeVisible()
  await signInWith({ page: device.page, email, password: NEW_PASSWORD })
  await expect(device.page).toHaveURL(/\/app\/?$/u)
  await device.context.close()
})

test("deleting a user removes them from the table, and their address can no longer sign in", async ({
  appPage,
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await signInAsAdmin({ appPage, authPage, page })
  const { email } = await addUser({ appPage, name: "Deleted Customer", page })
  const device = await openVerifiedDevice({ browsers: { baseURL, browser }, request, email })

  await userActions({ page, name: "Deleted Customer" }).click()
  await page.getByRole("menuitem", { name: "Delete user" }).click()
  await page.getByRole("alertdialog", { name: "Delete user?" }).getByRole("button", { name: "Delete user" }).click()
  await expect(page.getByText("User deleted.")).toBeVisible()
  await expect(page).toHaveURL(/\/admin\/users\/all$/u)
  await appPage.waitForAppReady()
  await page.getByRole("searchbox", { name: usersMessages.table.search }).fill(email)
  await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()

  await expectSignedOut(device.page)
  await signInWith({ page: device.page, email })
  await expect(device.page.getByText(authErrors.invalidEmailOrPassword)).toBeVisible()
  await device.context.close()
})

test("a customer and a signed-out visitor are refused the user list, a user's profile and adding a user, and nothing changes", async ({
  appPage,
  baseURL,
  page,
  playwright,
  request,
}) => {
  const refusal = await prepareRefusal({ baseURL, page, playwright, request })
  const { probe } = refusal
  const refusedEmail = `refused.${crypto.randomUUID()}@example.test`

  await gotoUsers({ appPage, page })
  const list = await recordReads({
    page,
    marker: probe.email,
    act: async () => {
      await page.getByRole("searchbox", { name: usersMessages.table.search }).fill(probe.email)
      await expect(usersTable(page).locator("tbody tr")).toHaveCount(1)
    },
  })
  const create = await interceptMutation({
    page,
    marker: refusedEmail,
    act: async () => {
      await page.getByRole("button", { name: "Add user", exact: true }).click()
      const dialog = page.getByRole("dialog", { name: "Add user" })
      await dialog.getByRole("textbox", { name: "Name" }).fill("Refused Newcomer")
      await dialog.getByRole("textbox", { name: "Email" }).fill(refusedEmail)
      await dialog.getByLabel("Password").fill(TEST_PASSWORD)
      await dialog.getByRole("button", { name: "Add user", exact: true }).click()
      await page.keyboard.press("Escape")
      await expect(dialog).toHaveCount(0)
    },
  })
  const read = await recordReads({
    page,
    marker: probe.id,
    act: async () => {
      await usersTable(page).getByRole("link", { name: REFUSED_PROBE }).click()
      await expect(page).toHaveURL(new RegExp(`/admin/users/${probe.id}$`, "u"))
      await appPage.waitForAppReady()
      await expect(card({ page, title: "Sessions" }).getByRole("listitem")).toHaveCount(1)
    },
  })

  await expectRefused({ calls: [...list, ...read, create], refusal })

  await gotoUsers({ appPage, page })
  await page.getByRole("searchbox", { name: usersMessages.table.search }).fill(refusedEmail)
  await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()
  await disposeRefusal(refusal)
})

test("a customer and a signed-out visitor are refused editing a user, changing their role, banning, unbanning and resetting their password, and nothing changes", async ({
  appPage,
  baseURL,
  page,
  playwright,
  request,
}) => {
  const refusal = await prepareRefusal({ baseURL, page, playwright, request })
  const { origin, probe, probeSession, visitor } = refusal
  const banned = await createUserAsAdmin({ page, origin, name: "Refused Banned Customer" })
  const banning = await page.request.post("/api/auth/admin/ban-user", { data: { userId: banned.id }, headers: { ...clientHeaders(), Origin: origin } })
  expect(banning.ok()).toBe(true)

  await openProfile({ appPage, id: probe.id, page })
  const update = await interceptMutation({
    page,
    marker: probe.id,
    act: async () => {
      await chooseUserAction({ page, name: REFUSED_PROBE, action: "Edit user" })
      const edit = page.getByRole("dialog", { name: "Edit user" })
      await edit.getByRole("textbox", { name: "Name" }).fill("Renamed Probe")
      await edit.getByRole("button", { name: "Save", exact: true }).click()
      await page.keyboard.press("Escape")
      await expect(edit).toHaveCount(0)
    },
  })
  const role = await interceptMutation({
    page,
    marker: probe.id,
    act: async () => {
      await userActions({ page, name: REFUSED_PROBE }).click()
      await page.getByRole("menuitem", { name: "Change role" }).click()
      await page.getByRole("menuitemradio", { name: "Admin" }).click()
    },
  })
  const ban = await interceptMutation({
    page,
    marker: probe.id,
    act: async () => {
      await chooseUserAction({ page, name: REFUSED_PROBE, action: "Ban user" })
      const confirm = page.getByRole("alertdialog", { name: "Ban user?" })
      await confirm.getByRole("button", { name: "Ban user" }).click()
      await expect(confirm).toHaveCount(0)
    },
  })
  const password = await interceptMutation({
    page,
    marker: probe.id,
    act: async () => {
      await chooseUserAction({ page, name: REFUSED_PROBE, action: "Reset password" })
      const dialog = page.getByRole("dialog", { name: "Reset password" })
      await dialog.getByLabel("New password").fill(NEW_PASSWORD)
      await dialog.getByRole("button", { name: "Reset password" }).click()
      await page.keyboard.press("Escape")
      await expect(dialog).toHaveCount(0)
    },
  })
  await openProfile({ appPage, id: banned.id, page })
  const unban = await interceptMutation({
    page,
    marker: banned.id,
    act: async () => {
      await chooseUserAction({ page, name: "Refused Banned Customer", action: "Unban user" })
    },
  })

  await expectRefused({ calls: [update, role, ban, unban, password], refusal })

  await reloadProfile({ appPage, page })
  await expect(accountDetail({ page, label: "Status" })).toHaveText("Banned")
  await openProfile({ appPage, id: probe.id, page })
  await expect(page.getByRole("heading", { level: 2, name: REFUSED_PROBE })).toBeVisible()
  await expect(accountDetail({ page, label: "Role" })).toHaveText("Customer")
  await expect(accountDetail({ page, label: "Status" })).toHaveText("Active")
  await expectSignedIn({ email: probe.email, session: probeSession })
  const signIn = await visitor.post("/api/auth/sign-in/email", { data: { email: probe.email, password: TEST_PASSWORD }, headers: { ...clientHeaders(), Origin: origin } })
  expect(signIn.ok()).toBe(true)
  await disposeRefusal(refusal)
})

test("a customer and a signed-out visitor are refused impersonating a user, revoking their sessions and deleting them, and nothing changes", async ({
  appPage,
  baseURL,
  page,
  playwright,
  request,
}) => {
  const refusal = await prepareRefusal({ baseURL, page, playwright, request })
  const { attacker, customer, probe, probeSession } = refusal

  await openProfile({ appPage, id: probe.id, page })
  const impersonate = await interceptMutation({
    page,
    marker: probe.id,
    act: async () => {
      await chooseUserAction({ page, name: REFUSED_PROBE, action: "Impersonate" })
    },
  })
  const sessions = card({ page, title: "Sessions" })
  const revokeSession = await interceptMutation({
    page,
    marker: "sessionId",
    act: async () => {
      await sessions.getByRole("button", { exact: true, name: "Revoke" }).click()
    },
  })
  const revokeSessions = await interceptMutation({
    page,
    marker: probe.id,
    act: async () => {
      await sessions.getByRole("button", { name: "Revoke all" }).click()
      const confirm = page.getByRole("alertdialog", { name: usersMessages.profile.sessions.revokeAllDialog.title })
      await confirm.getByRole("button", { name: "Revoke all" }).click()
      await expect(confirm).toHaveCount(0)
    },
  })
  const remove = await interceptMutation({
    page,
    marker: probe.id,
    act: async () => {
      await chooseUserAction({ page, name: REFUSED_PROBE, action: "Delete user" })
      const confirm = page.getByRole("alertdialog", { name: "Delete user?" })
      await confirm.getByRole("button", { name: "Delete user" }).click()
      await expect(confirm).toHaveCount(0)
    },
  })

  await expectRefused({ calls: [impersonate, revokeSession, revokeSessions, remove], refusal })

  await reloadProfile({ appPage, page })
  await expect(page.getByRole("heading", { level: 2, name: REFUSED_PROBE })).toBeVisible()
  await expect(card({ page, title: "Sessions" }).getByRole("listitem")).toHaveCount(1)
  await expectSignedIn({ email: probe.email, session: probeSession })
  await expectSignedIn({ email: attacker.email, session: customer })
  await disposeRefusal(refusal)
})

test("admin reads a buyer's licence, consent, first uses and refund terms on the profile", async ({
  appPage,
  authPage,
  page,
  request,
}, testInfo) => {
  await signInAsAdmin({ appPage, authPage, page })
  const { id } = await addUser({ appPage, name: "Licensed Buyer", page })
  const licence = page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { name: "Licence", exact: true }) })
  const detail = (label: string) => licence.getByText(label, { exact: true }).locator("xpath=following-sibling::dd")
  await expect(licence.getByText("This account has not bought a licence.")).toBeVisible()

  await deliverPaidOrder({ request, order: { tier: LICENSE_TIER.COMPLETE, userId: id, withdrawalConsent: true } })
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
  authPage,
  baseURL,
  page,
  request,
}) => {
  await signInAsAdmin({ appPage, authPage, page })
  const { id } = await addUser({ appPage, name: "Using Buyer", page })
  const licence = page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { name: "Licence", exact: true }) })
  const detail = (label: string) => licence.getByText(label, { exact: true }).locator("xpath=following-sibling::dd")
  const { key } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId: id } })
  const connection = await machineConnection({ key, baseURL })

  const activation = await sendToApi({ endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION, connection })
  assert(activation.success)
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(detail("First activation")).not.toHaveText("Never")
  await expect(detail("First template download")).toHaveText("Never")
  await expect(detail("Refund")).toHaveText(/^Refundable until /u)

  const bundle = await sendToApi({
    endpoint: API_ENDPOINT.BUNDLE,
    input: { body: { answers: STACK_DEFAULTS, version: TEST_BUNDLE.version }, params: { activationId: activation.data.activationId } },
    connection,
  })
  expect(bundle.success).toBe(true)
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const downloadedOn = (await detail("First template download").innerText()).trim()
  expect(downloadedOn).not.toBe("Never")
  await expect(detail("Refund")).toHaveText(
    `Not refundable. The buyer consented to immediate delivery, and the CLI downloaded templates with this licence on ${downloadedOn}.`,
  )
})

test.describe("a browser whose clock and time zone are not the server's", () => {
  test.use({ timezoneId: BROWSER_TIMEZONE })

  test("hydrates the dashboard and a user's sessions as the server printed them", async ({ appPage, authPage, page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.clock.setSystemTime(BROWSER_TIME)
    await signInAsAdmin({ appPage, authPage, page })
    await page.goto("/admin", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    const response = await page.goto(`/admin/users/${admin.id}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const html = (await response?.text()) ?? ""
    await appPage.waitForAppReady()
    const sessions = page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { name: "Sessions" }) })
    const activity = sessions.getByRole("listitem").first().locator("p").last()
    await appPage.waitForHydration(sessions)
    const printed = await activity.innerText()
    expect(html, `the server printed "${printed}"`).toContain(printed)
    expect(errors).toEqual([])
  })
})

test("a user who does not exist answers 404 with the not-found page and its title", async ({ appPage, authPage, page }) => {
  await signInAsAdmin({ appPage, authPage, page })

  const response = await page.goto(`${ROUTES.ADMIN.USERS.INDEX}/${crypto.randomUUID()}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()

  expect(response?.status()).toBe(HTTP_STATUS.NOT_FOUND)
  await expect(page).toHaveTitle(buildTitle({ locale: I18N.DEFAULT_LOCALE, title: notFoundMessages.metadata.title }))
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", ROBOTS.NOINDEX)
  await expect(page.getByRole("heading", { level: 1, name: notFoundMessages.title })).toBeVisible()
})
