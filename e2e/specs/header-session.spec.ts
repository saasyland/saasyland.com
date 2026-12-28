import type { Locator, Page } from "@playwright/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SESSION } from "~/src/modules/session/session.constants"

import { TEST_ADMIN, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { DESKTOP_VIEWPORT } from "~/e2e/data/viewports"
import { expect, signInThroughTheApi, signOutThroughTheApi, test } from "~/e2e/fixtures/auth"
import { SERVER_FUNCTIONS, SERVER_FUNCTION_PATH, serverFunctionRequests } from "~/e2e/fixtures/server-functions"
import { type BasePage, turnOnDataSaver, waitUntilIdle } from "~/e2e/pages/base-page"
import navigationMessages from "~/messages/en-US/components.custom.navigation.json" with { type: "json" }
import authNavigation from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import signInPage from "~/messages/en-US/pages.auth.sign-in.json" with { type: "json" }
import polishNavigationMessages from "~/messages/pl-PL/components.custom.navigation.json" with { type: "json" }
import polishAuthNavigation from "~/messages/pl-PL/navigation.auth.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const [SESSION_COOKIE] = SESSION.COOKIE_NAMES
const PIXEL_DIGITS = 1
const POLISH_HOME = "/pl-PL"

const LOCALES = [
  { home: ROUTES.HOME, labels: authNavigation.header, navigation: navigationMessages.ariaLabel },
  { home: POLISH_HOME, labels: polishAuthNavigation.header, navigation: polishNavigationMessages.ariaLabel },
] as const

const keepCookieOfEndedSession = async ({ origin, page }: { readonly origin: string; readonly page: Page }): Promise<void> => {
  await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
  const cookies = await page.context().cookies()
  await signOutThroughTheApi({ origin, request: page.request })
  await page.context().addCookies(cookies.filter(({ name }) => name === SESSION_COOKIE))
}

const headerOf = ({ name = navigationMessages.ariaLabel, page }: { readonly name?: string; readonly page: Page }): Locator =>
  page.getByRole("navigation", { name })

const linkBoxes = ({
  name = navigationMessages.ariaLabel,
  page,
}: {
  readonly name?: string
  readonly page: Page
}): Promise<{ readonly width: number; readonly x: number }[]> =>
  headerOf({ name, page })
    .getByRole("link")
    .evaluateAll((links) => links.map((link) => ({ width: link.getBoundingClientRect().width, x: link.getBoundingClientRect().x })))

const rounded = (boxes: readonly { width: number; x: number }[]): string[] =>
  boxes.map(({ width, x }) => `${x.toFixed(PIXEL_DIGITS)} ${width.toFixed(PIXEL_DIGITS)}`)

const expectSameBoxes = ({
  actual,
  expected,
}: {
  readonly actual: readonly { width: number; x: number }[]
  readonly expected: readonly { width: number; x: number }[]
}): void => {
  expect(rounded(actual)).toStrictEqual(rounded(expected))
}

const labelInsets = ({ name = navigationMessages.ariaLabel, page }: { readonly name?: string; readonly page: Page }): Promise<string[]> =>
  headerOf({ name, page })
    .getByRole("link")
    .evaluateAll(
      (links, digits) =>
        links.map((link) => {
          const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT)
          const label = document.createRange()
          for (let text = walker.nextNode(); text; text = walker.nextNode()) {
            if (text.parentElement?.checkVisibility() === true) {
              label.selectNodeContents(text)
              break
            }
          }

          return (link.getBoundingClientRect().width - label.getBoundingClientRect().width).toFixed(digits)
        }),
      PIXEL_DIGITS,
    )

const expectTextLinksSpacedAlike = async ({
  name = navigationMessages.ariaLabel,
  page,
}: {
  readonly name?: string
  readonly page: Page
}): Promise<void> => {
  const insets = await labelInsets({ name, page })
  const textLinks = insets.slice(1, -1)
  const [firstInset] = textLinks

  expect(textLinks).toStrictEqual(textLinks.map(() => firstInset))
}

const openQuietly = async ({
  appPage,
  page,
  path,
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly path: string
}): Promise<void> => {
  await page.addInitScript(turnOnDataSaver)
  await appPage.open(path)
  await waitUntilIdle(page)
}

test.describe("the header's account link", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(DESKTOP_VIEWPORT)
  })

  test("says Your account before any script runs for a signed-in visitor, and Sign in for everyone else", async ({
    origin,
    pageWithoutJavaScript,
  }) => {
    await pageWithoutJavaScript.setViewportSize(DESKTOP_VIEWPORT)
    for (const path of [ROUTES.HOME, ROUTES.COURSES.INDEX]) {
      const response = await pageWithoutJavaScript.goto(path)
      expect(response?.headers()["cache-control"]).toBe(HTTP.CACHE_CONTROL.REVALIDATE)
      await expect(
        headerOf({ page: pageWithoutJavaScript }).getByRole("link", { exact: true, name: authNavigation.header.signIn }),
      ).toBeVisible()
      await expect(
        headerOf({ page: pageWithoutJavaScript }).getByRole("link", { exact: true, name: authNavigation.header.account }),
      ).toHaveCount(0)
    }

    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: pageWithoutJavaScript.request })

    for (const path of [ROUTES.HOME, ROUTES.COURSES.INDEX]) {
      const response = await pageWithoutJavaScript.goto(path)
      expect(response?.headers()["cache-control"]).toBe(HTTP.CACHE_CONTROL.PRIVATE)
      expect(response?.headers()["vary"]).toContain("Cookie")
      await expect(pageWithoutJavaScript.locator("html")).toHaveAttribute(SESSION.ATTRIBUTE, "")
      await expect(
        headerOf({ page: pageWithoutJavaScript }).getByRole("link", { exact: true, name: authNavigation.header.account }),
      ).toBeVisible()
      await expect(
        headerOf({ page: pageWithoutJavaScript }).getByRole("link", { exact: true, name: authNavigation.header.signIn }),
      ).toHaveCount(0)
      await expect(
        pageWithoutJavaScript.getByRole("contentinfo").getByRole("link", { exact: true, name: authNavigation.footer.account }),
      ).toBeVisible()
    }
  })

  for (const locale of LOCALES) {
    test(`keeps every header link in place at ${locale.home} while the page loads, signed out and signed in, and spaces the account link like the others`, async ({
      appPage,
      origin,
      page,
      pageWithoutJavaScript,
    }) => {
      await pageWithoutJavaScript.setViewportSize(DESKTOP_VIEWPORT)
      await pageWithoutJavaScript.goto(locale.home)
      const signedOut = await linkBoxes({ name: locale.navigation, page: pageWithoutJavaScript })
      await expectTextLinksSpacedAlike({ name: locale.navigation, page: pageWithoutJavaScript })
      await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: pageWithoutJavaScript.request })
      await pageWithoutJavaScript.goto(locale.home)
      await expect(
        headerOf({ name: locale.navigation, page: pageWithoutJavaScript }).getByRole("link", { exact: true, name: locale.labels.account }),
      ).toBeVisible()
      const firstPaint = await linkBoxes({ name: locale.navigation, page: pageWithoutJavaScript })
      await expectTextLinksSpacedAlike({ name: locale.navigation, page: pageWithoutJavaScript })

      await openQuietly({ appPage, page, path: locale.home })
      expectSameBoxes({ actual: await linkBoxes({ name: locale.navigation, page }), expected: signedOut })
      await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
      await appPage.open(locale.home)
      const account = headerOf({ name: locale.navigation, page }).getByRole("link", { exact: true, name: locale.labels.account })
      await expect(account).toHaveAttribute("href", new RegExp(`${ROUTES.APP.INDEX}$`, "u"))

      expectSameBoxes({ actual: await linkBoxes({ name: locale.navigation, page }), expected: firstPaint })
    })
  }
})

test.describe("the header's session check", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(DESKTOP_VIEWPORT)
  })

  test("asks for its session with a reply that no cache may store", async ({ appPage, origin, page }) => {
    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
    const sessionCheck = page.waitForResponse((response) => response.url().includes(SERVER_FUNCTION_PATH))
    await openQuietly({ appPage, page, path: ROUTES.HOME })
    const response = await sessionCheck

    expect(response.request().method()).toBe(HTTP.METHOD.GET)
    expect(response.headers()["cache-control"]).toBe(HTTP.CACHE_CONTROL.PRIVATE)
  })

  test("asks for no session after sign-out, though the browser keeps the last sign-in method, and asks once while signed in", async ({
    appPage,
    origin,
    page,
  }) => {
    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
    const requests = serverFunctionRequests(page)
    const sessionCheck = page.waitForResponse((response) => response.url().includes(SERVER_FUNCTION_PATH))
    await openQuietly({ appPage, page, path: ROUTES.HOME })
    await sessionCheck
    expect(requests).toHaveLength(1)

    await signOutThroughTheApi({ origin, request: page.request })
    const cookies = await page.context().cookies()
    expect(cookies.map(({ name }) => name)).toContain(AUTH.LAST_LOGIN_METHOD_COOKIE)
    requests.length = 0
    for (const path of [ROUTES.HOME, ROUTES.DOCS.INDEX, ROUTES.BLOG.INDEX]) {
      await openQuietly({ appPage, page, path })
      await expect(headerOf({ page }).getByRole("link", { exact: true, name: authNavigation.header.signIn })).toBeVisible()
    }

    expect(requests).toStrictEqual([])
  })

  test("turns Your account back to Sign in once the check finds that the session behind the cookie has ended, laid out as for any signed-out visitor, and asks no more after", async ({
    appPage,
    origin,
    page,
    pageWithoutJavaScript,
  }) => {
    await pageWithoutJavaScript.setViewportSize(DESKTOP_VIEWPORT)
    await pageWithoutJavaScript.goto(ROUTES.HOME)
    const signedOut = await linkBoxes({ page: pageWithoutJavaScript })
    await keepCookieOfEndedSession({ origin, page })
    const requests = serverFunctionRequests(page)

    await openQuietly({ appPage, page, path: ROUTES.HOME })

    await expect(page.locator("html")).not.toHaveAttribute(SESSION.ATTRIBUTE)
    await expect(headerOf({ page }).getByRole("link", { exact: true, name: authNavigation.header.signIn })).toHaveAttribute(
      "href",
      ROUTES.AUTH.SIGN_IN,
    )
    expectSameBoxes({ actual: await linkBoxes({ page }), expected: signedOut })
    await expectTextLinksSpacedAlike({ page })
    expect(requests).toHaveLength(1)
    const cookies = await page.context().cookies()
    expect(cookies.map(({ name }) => name)).not.toContain(SESSION_COOKIE)

    await openQuietly({ appPage, page, path: ROUTES.DOCS.INDEX })
    expect(requests).toHaveLength(1)
  })
})

test.describe("the header's account link, pressed early", () => {
  test.beforeEach(async ({ page, pageWithoutJavaScript }) => {
    await page.setViewportSize(DESKTOP_VIEWPORT)
    await pageWithoutJavaScript.setViewportSize(DESKTOP_VIEWPORT)
  })

  test("leads a visitor whose session has ended from Your account, pressed before any script runs, to the sign-in form, which clears the cookie", async ({
    origin,
    pageWithoutJavaScript,
  }) => {
    await keepCookieOfEndedSession({ origin, page: pageWithoutJavaScript })
    await pageWithoutJavaScript.goto(ROUTES.HOME)

    await headerOf({ page: pageWithoutJavaScript }).getByRole("link", { exact: true, name: authNavigation.header.account }).click()

    await expect(pageWithoutJavaScript).toHaveURL(ROUTES.AUTH.SIGN_IN)
    await expect(pageWithoutJavaScript.getByRole("heading", { level: 1, name: signInPage.form.title })).toBeVisible()
    await pageWithoutJavaScript.goto(ROUTES.HOME)
    await expect(
      headerOf({ page: pageWithoutJavaScript }).getByRole("link", { exact: true, name: authNavigation.header.signIn }),
    ).toBeVisible()
  })

  test("leads a signed-in admin from Your account, pressed before any script runs, to the admin console", async ({
    origin,
    pageWithoutJavaScript,
  }) => {
    await signInThroughTheApi({ email: TEST_ADMIN.email, origin, request: pageWithoutJavaScript.request })
    await pageWithoutJavaScript.goto(ROUTES.HOME)

    await headerOf({ page: pageWithoutJavaScript }).getByRole("link", { exact: true, name: authNavigation.header.account }).click()

    await expect(pageWithoutJavaScript).toHaveURL(ROUTES.ADMIN.INDEX)
  })

  test("leads a signed-in customer from Your account, pressed while the session is still loading, to the workspace", async ({
    appPage,
    origin,
    page,
  }) => {
    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
    const held = Promise.withResolvers<void>()
    await page.route(SERVER_FUNCTIONS, async (route) => {
      await held.promise
      await route.continue()
    })
    await page.addInitScript(turnOnDataSaver)
    await appPage.open(ROUTES.HOME)
    const account = headerOf({ page }).getByRole("link", { exact: true, name: authNavigation.header.account })
    await expect(account).toHaveAttribute("href", ROUTES.AUTH.SIGN_IN)

    await account.click()
    held.resolve()

    await expect(page).toHaveURL(ROUTES.APP.INDEX)
  })
})
