import type { Locator, Page, Request } from "@playwright/test"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

import { TEST_ADMIN } from "~/e2e/data/accounts"
import { expect, signInThroughTheApi, signOutThroughTheApi, test } from "~/e2e/fixtures/auth"
import { holdServerFunctions, serverFunctionRequests } from "~/e2e/fixtures/server-functions"
import { type BasePage, watchPreloads } from "~/e2e/pages/base-page"
import coursesNavigation from "~/messages/en-US/navigation.courses.json" with { type: "json" }
import paymentsNavigation from "~/messages/en-US/navigation.payments.json" with { type: "json" }
import adminCourses from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import adminOrders from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }
import adminSidebar from "~/messages/en-US/pages.admin.sidebar.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const openConsole = async ({
  appPage,
  origin,
  page,
}: {
  readonly appPage: BasePage
  readonly origin: string
  readonly page: Page
}): Promise<Locator> => {
  await signInThroughTheApi({ email: TEST_ADMIN.email, origin, request: page.request })
  await appPage.open(ROUTES.ADMIN.INDEX)

  return page.getByRole("navigation", { exact: true, name: adminSidebar.navigationLabel })
}

const SCROLLED_VIEWPORT = { height: 480, width: 1280 } as const

const SCROLLED_OFFSET = 240

const scriptRequests = (page: Page): string[] => {
  const requests: string[] = []
  page.on("request", (request) => {
    if (request.resourceType() === "script") {
      requests.push(request.url())
    }
  })

  return requests
}

const unfinishedRequests = (page: Page): ReadonlySet<Request> => {
  const unfinished = new Set<Request>()
  const settle = (request: Request): void => {
    unfinished.delete(request)
  }
  page.on("request", (request) => {
    unfinished.add(request)
  })
  page.on("requestfinished", settle)
  page.on("requestfailed", settle)

  return unfinished
}

const POINTER_STOPS = [
  { x: 1, y: 1 },
  { x: 2, y: 2 },
] as const

const preloadConsole = async (page: Page): Promise<void> => {
  const unfinished = unfinishedRequests(page)
  const preloads = await watchPreloads(page)
  await expect
    .poll(async () => {
      for (const { x, y } of POINTER_STOPS) {
        await page.mouse.move(x, y)
      }

      return preloads.started()
    })
    .toBeGreaterThan(0)
  await preloads.finished()
  await expect.poll(() => unfinished.size).toBe(0)
}

const openEach = async ({
  appPage,
  entries,
  page,
}: {
  readonly appPage: BasePage
  readonly entries: readonly Locator[]
  readonly page: Page
}): Promise<void> => {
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
    (url) =>
      url.pathname === ROUTES.AUTH.SIGN_IN &&
      url.searchParams.get("redirect") === returnPath &&
      url.searchParams.get("error") === ERROR_CODES.SESSION_EXPIRED.code,
  )
  await expect(page.getByText(TEST_ADMIN.email, { exact: true })).toHaveCount(0)
}

test("an admin opens every console page again without a request, so returning to a page waits for nothing", async ({
  appPage,
  origin,
  page,
}) => {
  const sidebar = await openConsole({ appPage, origin, page })
  const links = sidebar.getByRole("link")
  await expect(links).toHaveCount(ADMIN_NAVIGATION.GROUPS.flatMap(({ items }) => items).length)
  const entries = await links.all()
  await openEach({ appPage, entries, page })
  const requests = serverFunctionRequests(page)

  await openEach({ appPage, entries, page })

  expect(requests).toStrictEqual([])
})

test("hovering a console entry loads its page, so the click opens it while every server function is held", async ({
  appPage,
  origin,
  page,
}) => {
  const sidebar = await openConsole({ appPage, origin, page })
  const courses = sidebar.getByRole("link", { exact: true, name: coursesNavigation.admin.courses })
  const preloads = await watchPreloads(page)
  await courses.hover()
  await expect.poll(preloads.pagesSinceOpen).toContain(ROUTES.ADMIN.COURSES.INDEX)
  const release = await holdServerFunctions(page)

  await courses.click()

  await expect(page.getByRole("heading", { level: 1, name: adminCourses.title })).toBeVisible()
  release()
})

test("a pointer that moves on the console loads the code and messages of its pages once it is idle, so a click on one loads no script", async ({
  appPage,
  origin,
  page,
}) => {
  const sidebar = await openConsole({ appPage, origin, page })
  await preloadConsole(page)
  const scripts = scriptRequests(page)

  await sidebar.getByRole("link", { exact: true, name: paymentsNavigation.admin.orders }).click()

  await expect(page.getByRole("heading", { level: 1, name: adminOrders.title })).toBeVisible()
  expect(scripts).toStrictEqual([])
})

test("an admin whose session ended elsewhere is sent to sign-in by the first server function that refuses it", async ({
  appPage,
  origin,
  page,
}) => {
  const sidebar = await openConsole({ appPage, origin, page })
  await signOutThroughTheApi({ origin, request: page.request })

  await sidebar.getByRole("link", { exact: true, name: coursesNavigation.admin.courses }).click()

  await expectSessionEnded({ page, returnPath: ROUTES.ADMIN.COURSES.INDEX })
})

test("a console link opens its page at the top of the scroller, and Back returns to the offset the admin left", async ({
  appPage,
  origin,
  page,
}) => {
  await page.setViewportSize(SCROLLED_VIEWPORT)
  const sidebar = await openConsole({ appPage, origin, page })
  const scroller = page.locator(`[data-scroll-restoration-id="${ELEMENT_IDS.WORKSPACE_SCROLL_RESTORATION}"]`)
  const scrollTop = (): Promise<number> => scroller.evaluate((element) => element.scrollTop)
  await scroller.evaluate((element, top) => {
    element.scrollTo({ top })
  }, SCROLLED_OFFSET)
  await expect.poll(scrollTop).toBe(SCROLLED_OFFSET)

  await sidebar.getByRole("link", { exact: true, name: paymentsNavigation.admin.orders }).click()
  await expect(page).toHaveURL((url) => url.pathname === ROUTES.ADMIN.ORDERS.INDEX)
  await appPage.waitForAppReady()
  await expect.poll(scrollTop).toBe(0)

  await page.goBack()
  await expect(page).toHaveURL((url) => url.pathname === ROUTES.ADMIN.INDEX)
  await appPage.waitForAppReady()
  await expect.poll(scrollTop).toBe(SCROLLED_OFFSET)
})
