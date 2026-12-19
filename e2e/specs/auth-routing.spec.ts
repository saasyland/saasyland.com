import type { Page } from "@playwright/test"

import { LOCAL_SERVER_ORIGIN } from "~/src/platform/local-server"
import { SESSION_EXPIRED_CODE } from "~/src/integrations/better-auth/auth.errors"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { SESSION_STALE_TIME_MS } from "~/src/modules/session/session.constants"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS, TEST_PASSWORD, TWO_FACTOR_TEST_EMAILS } from "~/e2e/data/accounts"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { completeTwoFactorThroughTheApi } from "~/e2e/fixtures/two-factor"
import { expect, test } from "~/e2e/fixtures/auth"
import { BasePage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"

import authNavigation from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"

const LANDING_CPU_SLOWDOWN = 4

const LESSON_PROGRESS_FUNCTION = "getCompletedLessons"

const SESSION_FUNCTION = "getCurrentSession"

const signInAsCustomer = async ({ origin, page }: { readonly origin: string; readonly page: Page }): Promise<void> => {
  const signedIn = await page.request.post("/api/auth/sign-in/email", {
    data: { email: TEST_ACCOUNTS[1].email, password: TEST_PASSWORD },
    headers: { [IP_ADDRESS_HEADER]: ownAddress(), Origin: origin },
  })
  expect(signedIn.ok()).toBe(true)
}

const serverFunctionPath = async (name: string): Promise<string> => `${SERVER_FUNCTION_PATH}${(await builtServerFunction(name)).id}`

const openWorkspace = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  const path = await serverFunctionPath(LESSON_PROGRESS_FUNCTION)
  const lessonProgressRead = page.waitForResponse((response) => response.url().includes(path))
  await page.goto(ROUTES.APP.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await lessonProgressRead
}

const signOutElsewhere = async (page: Page): Promise<void> => {
  const signedOut = await page.request.post("/api/auth/sign-out", { data: {}, headers: { Origin: new URL(page.url()).origin } })
  expect(signedOut.ok()).toBe(true)
}

test.describe("auth routing", () => {
  test("unauthenticated /admin redirects to sign-in", async ({ page }) => {
    const response = await page.goto("/admin", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    expect(response?.status()).toBeLessThan(400)
    await expect(page).toHaveURL(/\/auth\/sign-in/u)
  })

  test("unauthenticated /en/admin redirects to sign-in (default locale drops /en prefix)", async ({ page }) => {
    await page.goto("/en/admin", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await expect(page).toHaveURL(/\/auth\/sign-in/u)
  })

  test("unauthenticated /app redirects to sign-in", async ({ page }) => {
    await page.goto("/app", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await expect(page).toHaveURL(/\/auth\/sign-in/u)
  })

  test("unauthenticated localized /pl/app redirects to localized sign-in", async ({ page }) => {
    await page.goto("/pl/app", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await expect(page).toHaveURL(/\/pl-PL\/auth\/sign-in/u)
  })

  test("auth callback without session redirects to sign-in", async ({ page }) => {
    await page.goto("/auth/callback", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await expect(page).toHaveURL(/\/auth\/sign-in/u)
  })
})

for (const account of TEST_ACCOUNTS) {
  test(`${account.role} bypasses sign-in and sign-up on direct and client navigation`, async ({ baseURL, context }) => {
    const errors: string[] = []
    context.on("weberror", (webError) => errors.push(webError.error().message))
    const signedIn = await context.request.post("/api/auth/sign-in/email", {
      data: { email: account.email, password: TEST_PASSWORD },
      headers: { [IP_ADDRESS_HEADER]: ownAddress(), Origin: baseURL ?? LOCAL_SERVER_ORIGIN },
    })
    expect(signedIn.ok()).toBe(true)
    if (TWO_FACTOR_TEST_EMAILS.includes(account.email)) {
      await completeTwoFactorThroughTheApi({ request: context.request, origin: baseURL ?? LOCAL_SERVER_ORIGIN })
    }
    const workspace = account.role === ROLE_CODES.ADMIN ? "/admin" : "/app"
    for (const prefix of ["", "/pl-PL"]) {
      for (const route of ["/auth/sign-in", "/auth/sign-up"]) {
        const tab = await context.newPage()
        const response = await tab.goto(`${prefix}${route}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
        await expect(tab).toHaveURL(new RegExp(`${prefix}${workspace}/?$`, "u"))
        const html = await response?.text()
        expect(html).not.toContain('id="sign-in-form"')
        expect(html).not.toContain('id="sign-up-form"')
        await new BasePage(tab).waitForAppReady()
        await expect(tab.getByRole("heading").first()).toBeVisible()
        await tab.close()
      }
    }
    const fromForgotPassword = await context.newPage()
    await fromForgotPassword.goto(ROUTES.AUTH.FORGOT_PASSWORD, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const forgotPasswordPage = new BasePage(fromForgotPassword)
    await forgotPasswordPage.waitForAppReady()
    await forgotPasswordPage.waitForHydration(fromForgotPassword.getByRole("main"))
    await fromForgotPassword.locator(`a[href^="${ROUTES.AUTH.SIGN_IN}"]`).first().click()
    await expect(fromForgotPassword).toHaveURL(new RegExp(`${workspace}/?$`, "u"))
    await forgotPasswordPage.waitForAppReady()
    await expect(fromForgotPassword.locator("#sign-in-form, #sign-up-form")).toHaveCount(0)
    await fromForgotPassword.close()
    expect(errors).toEqual([])
  })
}

test("a client navigation once the cached session is stale rechecks an ended session despite cached workspace data", async ({
  appPage,
  authPage,
  baseURL,
  page,
}) => {
  await page.clock.install()
  await signInAsCustomer({ page, origin: baseURL ?? LOCAL_SERVER_ORIGIN })
  await openWorkspace({ page, appPage })
  await signOutElsewhere(page)
  await page.clock.fastForward(SESSION_STALE_TIME_MS)
  await page.getByRole("navigation", { name: "App navigation", exact: true }).getByRole("link", { name: "Settings", exact: true }).click()
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === ROUTES.AUTH.SIGN_IN &&
      url.searchParams.get("redirect") === ROUTES.APP.SETTINGS.INDEX &&
      url.searchParams.get("error") === SESSION_EXPIRED_CODE,
  )
  await appPage.waitForAppReady()
  await expect(page.getByRole("status")).toHaveText("Your session ended. Sign in to continue to Settings.")
  await expect(authPage.signInSubmitButton()).toBeVisible()
  await expect(page.getByText(TEST_ACCOUNTS[1].email, { exact: true })).toHaveCount(0)
  await page.goto("/auth/sign-up", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(/\/auth\/sign-up$/u)
  await appPage.waitForAppReady()
  await expect(page.locator("#sign-up-form")).toBeVisible()
})

test("a workspace link pressed after hovering it, which already found the ended session, still says the session ended", async ({
  appPage,
  baseURL,
  page,
}) => {
  const serverFunctions = { finished: 0, started: 0 }
  page.on("request", (request) => {
    if (request.url().includes(SERVER_FUNCTION_PATH)) serverFunctions.started += 1
  })
  page.on("requestfinished", (request) => {
    if (request.url().includes(SERVER_FUNCTION_PATH)) serverFunctions.finished += 1
  })
  await page.clock.install()
  await signInAsCustomer({ page, origin: baseURL ?? LOCAL_SERVER_ORIGIN })
  await openWorkspace({ page, appPage })
  const navigation = page.getByRole("navigation", { name: "App navigation", exact: true })
  await appPage.waitForHydration(navigation)
  await signOutElsewhere(page)
  await page.clock.fastForward(SESSION_STALE_TIME_MS)
  const settings = navigation.getByRole("link", { name: "Settings", exact: true })
  const startedBeforeHover = serverFunctions.started
  await settings.hover()
  await expect.poll(() => serverFunctions.started).toBeGreaterThan(startedBeforeHover)
  await expect.poll(() => serverFunctions.started - serverFunctions.finished).toBe(0)

  await settings.click()

  await expect(page).toHaveURL(
    (url) =>
      url.pathname === ROUTES.AUTH.SIGN_IN &&
      url.searchParams.get("redirect") === ROUTES.APP.SETTINGS.INDEX &&
      url.searchParams.get("error") === SESSION_EXPIRED_CODE,
  )
  await appPage.waitForAppReady()
  await expect(page.getByRole("status")).toHaveText("Your session ended. Sign in to continue to Settings.")
})

test("a workspace read refused because the session ended elsewhere sends the visitor to sign-in without retrying it, saying the session ended", async ({
  appPage,
  baseURL,
  page,
}) => {
  const [progressPath, sessionPath] = await Promise.all([serverFunctionPath(LESSON_PROGRESS_FUNCTION), serverFunctionPath(SESSION_FUNCTION)])
  const requested = Promise.withResolvers<void>()
  const released = Promise.withResolvers<void>()
  const readsAfterRefusal: string[] = []
  await page.route(`**${progressPath}*`, async (route) => {
    requested.resolve()
    await released.promise
    await route.continue()
  })
  await signInAsCustomer({ page, origin: baseURL ?? LOCAL_SERVER_ORIGIN })
  await page.goto(ROUTES.APP.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await requested.promise
  await signOutElsewhere(page)
  page.on("request", (request) => {
    if (request.url().includes(progressPath)) readsAfterRefusal.push(LESSON_PROGRESS_FUNCTION)
    if (request.url().includes(sessionPath)) readsAfterRefusal.push(SESSION_FUNCTION)
  })

  released.resolve()

  await expect(page).toHaveURL(
    (url) =>
      url.pathname === ROUTES.AUTH.SIGN_IN &&
      url.searchParams.get("redirect") === ROUTES.APP.INDEX &&
      url.searchParams.get("error") === SESSION_EXPIRED_CODE,
  )
  await appPage.waitForAppReady()
  await expect(page.getByRole("status")).toHaveText("Your session ended. Sign in to continue to Overview.")
  expect(readsAfterRefusal[0]).toBe(SESSION_FUNCTION)
})

test("a signed-in visitor who presses a header link while the landing page hydrates opens the workspace without a hydration error", async ({
  appPage,
  baseURL,
  browserName,
  page,
}) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await signInAsCustomer({ page, origin: baseURL ?? LOCAL_SERVER_ORIGIN })
  if (browserName === "chromium") {
    const devtools = await page.context().newCDPSession(page)
    await devtools.send("Emulation.setCPUThrottlingRate", { rate: LANDING_CPU_SLOWDOWN })
  }
  await page.goto("/", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("banner").getByRole("link", { exact: true, name: authNavigation.header.account }).first().click()
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible()
  expect(errors).toEqual([])
})
