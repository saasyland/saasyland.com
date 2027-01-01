import type { Locator, Page, Route } from "@playwright/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { SESSION } from "~/src/modules/session/session.constants"

import { TEST_ACCOUNTS, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { expect, signInThroughTheApi, signOutThroughTheApi, test } from "~/e2e/fixtures/auth"
import { CHROMIUM_TAG, slowDownCpu } from "~/e2e/fixtures/chromium"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { SERVER_FUNCTION_PATH, SESSION_FUNCTION, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage } from "~/e2e/pages/base-page"
import authSession from "~/messages/en-US/auth.session.json" with { type: "json" }
import authNavigation from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const GUEST_PAGES = ["", "/pl-PL"].flatMap((prefix) => [ROUTES.AUTH.SIGN_IN, ROUTES.AUTH.SIGN_UP].map((route) => ({ prefix, route })))

const LESSON_PROGRESS_FUNCTION = "getCompletedLessons"

const serverFunctionPath = async (name: string): Promise<string> => {
  const serverFunction = await builtServerFunction(name)

  return `${SERVER_FUNCTION_PATH}${serverFunction.id}`
}

const openWorkspace = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  const path = await serverFunctionPath(LESSON_PROGRESS_FUNCTION)
  const lessonProgressRead = page.waitForResponse((response) => response.url().includes(path))
  await appPage.open(ROUTES.APP.INDEX)
  await lessonProgressRead
}

test.describe("auth routing", () => {
  test("unauthenticated /admin redirects to sign-in", async ({ page }) => {
    const response = await page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    expect(response?.status()).toBeLessThan(HTTP.STATUS.BAD_REQUEST)
    await expect(page).toHaveURL(/\/auth\/sign-in/u)
  })

  test("unauthenticated /en/admin redirects to sign-in (default locale drops /en prefix)", async ({ page }) => {
    await page.goto("/en/admin", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await expect(page).toHaveURL(/\/auth\/sign-in/u)
  })

  test("unauthenticated /app redirects to sign-in", async ({ page }) => {
    await page.goto(ROUTES.APP.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await expect(page).toHaveURL(/\/auth\/sign-in/u)
  })

  test("unauthenticated localized /pl/app redirects to localized sign-in", async ({ page }) => {
    await page.goto("/pl/app", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await expect(page).toHaveURL(/\/pl-PL\/auth\/sign-in/u)
  })

  test("auth callback without session redirects to sign-in", async ({ page }) => {
    await page.goto(ROUTES.AUTH.CALLBACK, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await expect(page).toHaveURL(/\/auth\/sign-in/u)
  })
})

for (const account of TEST_ACCOUNTS) {
  test(`${account.role} bypasses sign-in and sign-up on direct and client navigation`, async ({ context, origin }) => {
    const errors: string[] = []
    context.on("weberror", (webError) => errors.push(webError.error().message))
    await signInThroughTheApi({ email: account.email, origin, request: context.request })

    await test.step("the sign-in and the sign-up page send them to their workspace in both languages", async () => {
      for (const { prefix, route } of GUEST_PAGES) {
        await using tab = await context.newPage()
        const response = await tab.goto(`${prefix}${route}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
        await expect(tab).toHaveURL(new RegExp(`${prefix}${account.workspace}/?$`, "u"))
        const html = await response?.text()
        expect(html).not.toContain('id="sign-in-form"')
        expect(html).not.toContain('id="sign-up-form"')
        await new BasePage(tab).waitForAppReady()
        await expect(tab.getByRole("heading").first()).toBeVisible()
      }
    })

    await test.step("a link to sign-in on another page sends them there too", async () => {
      await using fromForgotPassword = await context.newPage()
      await fromForgotPassword.goto(ROUTES.AUTH.FORGOT_PASSWORD, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      const forgotPasswordPage = new BasePage(fromForgotPassword)
      await forgotPasswordPage.waitForAppReady()
      await waitForHydration(fromForgotPassword.getByRole("main"))
      await fromForgotPassword.locator(`a[href^="${ROUTES.AUTH.SIGN_IN}"]`).first().click()
      await expect(fromForgotPassword).toHaveURL(new RegExp(`${account.workspace}/?$`, "u"))
      await forgotPasswordPage.waitForAppReady()
      await expect(fromForgotPassword.locator("#sign-in-form, #sign-up-form")).toHaveCount(0)
    })

    expect(errors).toStrictEqual([])
  })
}

const workspaceLink = ({ name, page }: { readonly name: string; readonly page: Page }): Locator =>
  page.getByRole("navigation", { exact: true, name: "App navigation" }).getByRole("link", { exact: true, name })

test("a client navigation once the cached session is stale rechecks an ended session despite cached workspace data", async ({
  appPage,
  authPage,
  origin,
  page,
}) => {
  await page.clock.install()
  await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
  await openWorkspace({ appPage, page })
  await signOutThroughTheApi({ origin, request: page.request })
  await page.clock.fastForward(SESSION.STALE_TIME_MS)
  await workspaceLink({ name: "Settings", page }).click()
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === ROUTES.AUTH.SIGN_IN &&
      url.searchParams.get("redirect") === ROUTES.APP.SETTINGS.INDEX &&
      url.searchParams.get("error") === ERROR_CODES.SESSION_EXPIRED.code,
  )
  await appPage.waitForAppReady()
  await expect(page.getByRole("status")).toHaveText("Your session ended. Sign in to continue to Settings.")
  await expect(authPage.signInSubmitButton()).toBeVisible()
  await expect(page.getByText(TEST_CUSTOMER.email, { exact: true })).toHaveCount(0)
  await page.goto(ROUTES.AUTH.SIGN_UP, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(/\/auth\/sign-up$/u)
  await appPage.waitForAppReady()
  await expect(page.locator("#sign-up-form")).toBeVisible()
})

const expectSessionEnded = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === ROUTES.AUTH.SIGN_IN &&
      url.searchParams.get("redirect") === ROUTES.APP.INDEX &&
      url.searchParams.get("error") === ERROR_CODES.SESSION_EXPIRED.code,
  )
  await appPage.waitForAppReady()
  await expect(page.getByRole("status")).toHaveText("Your session ended. Sign in to continue to Overview.")
}

test("a pointer on a workspace link that finds the ended session leaves the workspace without a click, saying the session ended", async ({
  appPage,
  origin,
  page,
}) => {
  await page.clock.install()
  await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
  await openWorkspace({ appPage, page })
  const settings = workspaceLink({ name: "Settings", page })
  await waitForHydration(settings)
  await signOutThroughTheApi({ origin, request: page.request })
  await page.clock.fastForward(SESSION.STALE_TIME_MS)

  await settings.hover()

  await expectSessionEnded({ appPage, page })
})

test("signing out in one tab takes the other one to sign-in when the visitor comes back to it after a minute, saying the session ended", async ({
  appPage,
  context,
  origin,
  page,
}) => {
  await page.clock.install()
  await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
  await openWorkspace({ appPage, page })
  await waitForHydration(workspaceLink({ name: "Settings", page }))
  const otherTab = await context.newPage()
  await new BasePage(otherTab).open(ROUTES.APP.INDEX)
  await otherTab.getByRole("button", { exact: true, name: authSession.signOut }).click()
  await expect(otherTab).toHaveURL(ROUTES.AUTH.SIGN_IN)
  await expect(page).toHaveURL(ROUTES.APP.INDEX)

  await page.clock.fastForward(SESSION.STALE_TIME_MS)
  await page.evaluate(() => globalThis.dispatchEvent(new Event("visibilitychange")))

  await expectSessionEnded({ appPage, page })
  await expect(page.getByText(TEST_CUSTOMER.email, { exact: true })).toHaveCount(0)
})

test("signing out while the session is being read keeps the visitor signed out once the answer arrives", async ({
  appPage,
  origin,
  page,
}) => {
  await page.clock.install()
  await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
  await openWorkspace({ appPage, page })
  const settings = workspaceLink({ name: "Settings", page })
  await waitForHydration(settings)
  const sessionPath = await serverFunctionPath(SESSION_FUNCTION)
  const answered = Promise.withResolvers<Route>()
  await page.route(
    `**${sessionPath}*`,
    (route) => {
      answered.resolve(route)
    },
    { times: 1 },
  )
  await page.clock.fastForward(SESSION.STALE_TIME_MS)
  await settings.hover()
  const read = await answered.promise
  const response = await read.fetch()

  await page.getByRole("button", { exact: true, name: authSession.signOut }).click()
  await expect(page).toHaveURL(ROUTES.AUTH.SIGN_IN)
  await read.fulfill({ response })
  await page.getByRole("link", { exact: true, name: "Sign up" }).click()

  await expect(page).toHaveURL(ROUTES.AUTH.SIGN_UP)
  await expect(page.locator("#sign-up-form")).toBeVisible()
})

test("a workspace read refused because the session ended elsewhere sends the visitor to sign-in without retrying it, saying the session ended", async ({
  appPage,
  origin,
  page,
}) => {
  const [progressPath, sessionPath] = await Promise.all([
    serverFunctionPath(LESSON_PROGRESS_FUNCTION),
    serverFunctionPath(SESSION_FUNCTION),
  ])
  const requested = Promise.withResolvers<void>()
  const released = Promise.withResolvers<void>()
  const readsAfterRefusal: string[] = []
  await page.route(`**${progressPath}*`, async (route) => {
    requested.resolve()
    await released.promise
    await route.continue()
  })
  await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
  await appPage.open(ROUTES.APP.INDEX)
  await requested.promise
  await signOutThroughTheApi({ origin, request: page.request })
  page.on("request", (request) => {
    if (request.url().includes(progressPath)) {
      readsAfterRefusal.push(LESSON_PROGRESS_FUNCTION)
    }

    if (request.url().includes(sessionPath)) {
      readsAfterRefusal.push(SESSION_FUNCTION)
    }
  })

  released.resolve()

  await expect(page).toHaveURL(
    (url) =>
      url.pathname === ROUTES.AUTH.SIGN_IN &&
      url.searchParams.get("redirect") === ROUTES.APP.INDEX &&
      url.searchParams.get("error") === ERROR_CODES.SESSION_EXPIRED.code,
  )
  await appPage.waitForAppReady()
  await expect(page.getByRole("status")).toHaveText("Your session ended. Sign in to continue to Overview.")
  const [firstRead] = readsAfterRefusal
  expect(firstRead).toBe(SESSION_FUNCTION)
})

const expectWorkspaceFromHydratingPage = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await appPage.open("/")
  await page.getByRole("banner").getByRole("link", { exact: true, name: authNavigation.header.account }).first().click()
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()
  await expect(page.getByRole("heading", { exact: true, name: "Overview" })).toBeVisible()
  expect(errors).toStrictEqual([])
}

test("a signed-in visitor who presses a header link while the landing page hydrates opens the workspace without a hydration error", async ({
  appPage,
  origin,
  page,
}) => {
  await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
  await expectWorkspaceFromHydratingPage({ appPage, page })
})

test(
  "a signed-in visitor on a slow processor who presses a header link while the landing page hydrates opens the workspace without a hydration error",
  { tag: CHROMIUM_TAG },
  async ({ appPage, origin, page }) => {
    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
    await slowDownCpu(page)
    await expectWorkspaceFromHydratingPage({ appPage, page })
  },
)
