import type { Locator, Page, Request } from "@playwright/test"

import coursesNavigation from "~/messages/en-US/navigation.courses.json" with { type: "json" }
import paymentsNavigation from "~/messages/en-US/navigation.payments.json" with { type: "json" }
import adminCourses from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import adminOrders from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }
import adminSidebar from "~/messages/en-US/pages.admin.sidebar.json" with { type: "json" }
import { LOCAL_SERVER_ORIGIN } from "~/src/platform/local-server"

import { WORKSPACE_SCROLL_RESTORATION_ID } from "~/src/presentation/theme/layout"
import { BUILD_FILES_PATH_PREFIX } from "~/src/platform/static-files"
import { SESSION_EXPIRED_CODE } from "~/src/integrations/better-auth/auth.errors"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { expect, test } from "~/e2e/fixtures/auth"
import { completeTwoFactorThroughTheApi } from "~/e2e/fixtures/two-factor"
import type { BasePage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"

const [admin] = TEST_ACCOUNTS

const SERVER_FUNCTION = "**/_serverFn/**"

const signInThroughTheApi = async ({ baseURL, page }: { readonly baseURL: string | undefined; readonly page: Page }): Promise<void> => {
  const signedIn = await page.request.post("/api/auth/sign-in/email", {
    data: { email: admin.email, password: TEST_PASSWORD },
    headers: { [IP_ADDRESS_HEADER]: ownAddress(), Origin: baseURL ?? LOCAL_SERVER_ORIGIN },
  })
  expect(signedIn.ok()).toBe(true)
  await completeTwoFactorThroughTheApi({ request: page.request, origin: baseURL ?? LOCAL_SERVER_ORIGIN })
}

const openConsole = async ({ appPage, baseURL, page }: { readonly appPage: BasePage; readonly baseURL: string | undefined; readonly page: Page }): Promise<Locator> => {
  await signInThroughTheApi({ page, baseURL })
  await page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  return page.getByRole("navigation", { exact: true, name: adminSidebar.navigationLabel })
}

const SCROLLED_VIEWPORT = { height: 480, width: 1280 } as const

const SCROLLED_OFFSET = 240

const signOutElsewhere = async (page: Page): Promise<void> => {
  const signedOut = await page.request.post("/api/auth/sign-out", { data: {}, headers: { Origin: new URL(page.url()).origin } })
  expect(signedOut.ok()).toBe(true)
}

const serverFunctionRequests = (page: Page): string[] => {
  const requests: string[] = []
  page.on("request", (request) => {
    if (request.url().includes("/_serverFn/")) requests.push(request.url())
  })
  return requests
}

const scriptRequests = (page: Page): string[] => {
  const requests: string[] = []
  page.on("request", (request) => {
    if (request.resourceType() === "script") requests.push(request.url())
  })
  return requests
}

const ORDERS_CHUNK = `${BUILD_FILES_PATH_PREFIX}admin.orders.index-`
const QUIET_MS = 500

const trackRequests = (page: Page): (() => boolean) => {
  const pending = new Set<Request>()
  let lastActivity = Date.now()
  page.on("request", (request) => {
    pending.add(request)
    lastActivity = Date.now()
  })
  const settle = (request: Request): void => {
    pending.delete(request)
    lastActivity = Date.now()
  }
  page.on("requestfinished", settle)
  page.on("requestfailed", settle)
  return () => pending.size === 0 && Date.now() - lastActivity > QUIET_MS
}

const POINTER_STOPS = [
  { x: 1, y: 1 },
  { x: 2, y: 2 },
] as const

const PRELOAD_START_POLL_MS = 2000

const preloadConsole = async (page: Page): Promise<void> => {
  const isQuiet = trackRequests(page)
  let preloading = false
  page.on("request", (request) => {
    if (request.url().includes(ORDERS_CHUNK)) preloading = true
  })
  await expect(async () => {
    for (const { x, y } of POINTER_STOPS) {
      await page.mouse.move(x, y)
    }
    await expect.poll(() => preloading, { timeout: PRELOAD_START_POLL_MS }).toBe(true)
  }).toPass()
  await expect.poll(isQuiet).toBe(true)
}

const holdServerFunctions = async (page: Page): Promise<() => void> => {
  const held = Promise.withResolvers<void>()
  await page.route(SERVER_FUNCTION, async (route) => {
    await held.promise
    await route.continue()
  })
  return held.resolve
}

const openEach = async ({ appPage, entries, page }: { readonly appPage: BasePage; readonly entries: readonly Locator[]; readonly page: Page }): Promise<void> => {
  for (const entry of entries) {
    const href = await entry.getAttribute("href")
    await entry.click()
    await expect(page).toHaveURL((url) => url.pathname.startsWith(String(href)))
    await appPage.waitForAppReady()
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  }
}

const expectSessionEnded = async ({ page, returnPath }: { readonly page: Page; readonly returnPath: string }): Promise<void> => {
  await expect(page).toHaveURL(
    (url) => url.pathname === ROUTES.AUTH.SIGN_IN && url.searchParams.get("redirect") === returnPath && url.searchParams.get("error") === SESSION_EXPIRED_CODE,
  )
  await expect(page.getByText(admin.email, { exact: true })).toHaveCount(0)
}

test("an admin opens every console page again without a request, so returning to a page waits for nothing", async ({
  appPage,
  baseURL,
  page,
}) => {
  const sidebar = await openConsole({ page, appPage, baseURL })
  const entries = await sidebar.getByRole("link").all()
  await openEach({ page, appPage, entries })
  const requests = serverFunctionRequests(page)

  await openEach({ page, appPage, entries })

  expect(requests).toEqual([])
})

test("hovering a console entry loads its page, so the click opens it while every server function is held", async ({ appPage, baseURL, page }) => {
  const sidebar = await openConsole({ page, appPage, baseURL })
  const courses = sidebar.getByRole("link", { exact: true, name: coursesNavigation.admin.courses })
  const requests = serverFunctionRequests(page)
  await courses.hover()
  await expect.poll(() => requests.length).toBeGreaterThan(0)
  await page.waitForLoadState("networkidle")
  const release = await holdServerFunctions(page)

  await courses.click()

  await expect(page.getByRole("heading", { level: 1, name: adminCourses.title })).toBeVisible()
  release()
})

test("a pointer that moves on the console loads the code and messages of its pages once it is idle, so a click on one loads no script", async ({
  appPage,
  baseURL,
  page,
}) => {
  const sidebar = await openConsole({ page, appPage, baseURL })
  await preloadConsole(page)
  const scripts = scriptRequests(page)

  await sidebar.getByRole("link", { exact: true, name: paymentsNavigation.admin.orders }).click()

  await expect(page.getByRole("heading", { level: 1, name: adminOrders.title })).toBeVisible()
  expect(scripts).toEqual([])
})

test("an admin whose session ended elsewhere is sent to sign-in by the first server function that refuses it", async ({ appPage, baseURL, page }) => {
  const sidebar = await openConsole({ page, appPage, baseURL })
  await signOutElsewhere(page)

  await sidebar.getByRole("link", { exact: true, name: coursesNavigation.admin.courses }).click()

  await expectSessionEnded({ page, returnPath: ROUTES.ADMIN.COURSES.INDEX })
})

test("a console link opens its page at the top of the scroller, and Back returns to the offset the admin left", async ({
  appPage,
  baseURL,
  page,
}) => {
  await page.setViewportSize(SCROLLED_VIEWPORT)
  const sidebar = await openConsole({ page, appPage, baseURL })
  const scroller = page.locator(`[data-scroll-restoration-id="${WORKSPACE_SCROLL_RESTORATION_ID}"]`)
  const scrollTop = (): Promise<number> => scroller.evaluate((element) => element.scrollTop)
  await scroller.evaluate((element, top) => {
    element.scrollTo({ top })
  }, SCROLLED_OFFSET)
  await expect.poll(scrollTop).toBe(SCROLLED_OFFSET)

  await sidebar.getByRole("link", { exact: true, name: paymentsNavigation.admin.orders }).click()
  await expect(page).toHaveURL((url) => url.pathname === ROUTES.ADMIN.ORDERS)
  await appPage.waitForAppReady()
  await expect.poll(scrollTop).toBe(0)

  await page.goBack()
  await expect(page).toHaveURL((url) => url.pathname === ROUTES.ADMIN.INDEX)
  await appPage.waitForAppReady()
  await expect.poll(scrollTop).toBe(SCROLLED_OFFSET)
})
