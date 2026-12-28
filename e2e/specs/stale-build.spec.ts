import type { Locator, Page, Request, Route } from "@playwright/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import { TEST_PREVIEW_LESSON, testLessonPath } from "~/e2e/data/courses"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { expect, test } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage, turnOnDataSaver } from "~/e2e/pages/base-page"
import errors from "~/messages/en-US/errors.global.json" with { type: "json" }
import blog from "~/messages/en-US/pages.blog.json" with { type: "json" }
import privacy from "~/messages/en-US/pages.legal.privacy.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const BLOG_CODE = new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}_site\._marketing\.blog[.-][\w.-]+\.js$`, "u")

const ENTRY_CODE = new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}index-[\w-]+\.js$`, "u")

const LAYOUT_CODE = new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}_site(?:\._marketing)?-[\w-]+\.js$`, "u")

const DECIDING_ERROR = "[data-slot=default-error]"

const LESSON_CODE = new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}_site\._marketing\.courses\._course\._lesson-[\w-]+\.js$`, "u")

const LESSON = testLessonPath(TEST_PREVIEW_LESSON.slug)

const RELOADS_BEFORE_THE_ERROR_PAGE = 1

const WEBKIT = "webkit"

const CANCELLED_LOAD = "cancelled"

const WAITING_FOR_VISITOR_KEY = "__e2eWaitingForVisitor"

const markWaitingForVisitor = (key: string): void => {
  let leaving = false
  const waiting = Promise.withResolvers<void>()
  Reflect.set(globalThis, key, waiting.promise)
  globalThis.addEventListener("beforeunload", () => {
    leaving = true
  })
  globalThis.addEventListener = new Proxy(globalThis.addEventListener, {
    apply: (listen, page, listener: Parameters<Window["addEventListener"]>) => {
      if (leaving && listener.includes("pageshow")) {
        waiting.resolve()
      }

      Reflect.apply(listen, page, listener)
    },
  })
}

const waitUntilWaitingForVisitor = async (page: Page): Promise<void> => {
  await page.evaluate(async (key) => {
    const waiting: unknown = Reflect.get(globalThis, key)
    if (waiting instanceof Promise) {
      await waiting

      return
    }

    throw new TypeError(`${key} holds no promise`)
  }, WAITING_FOR_VISITOR_KEY)
}

const WAITING_ERROR_RECORDER = "__e2eReportWaitingError"

const reportWaitingError = ({ recorder, selector }: { readonly recorder: string; readonly selector: string }): void => {
  const observer = new MutationObserver(() => {
    const report: unknown = Reflect.get(globalThis, recorder)
    if (typeof report === "function" && document.querySelector(`${selector}[aria-busy="true"]`) instanceof Element) {
      observer.disconnect()
      Reflect.apply(report, globalThis, [])
    }
  })
  observer.observe(document, { attributeFilter: ["aria-busy"], attributes: true, childList: true, subtree: true })
}

const recordWaitingError = async ({ page }: { readonly page: Page }): Promise<{ readonly waited: () => boolean }> => {
  let waited = false
  await page.exposeFunction(WAITING_ERROR_RECORDER, () => {
    waited = true
  })
  await page.addInitScript(reportWaitingError, { recorder: WAITING_ERROR_RECORDER, selector: DECIDING_ERROR })

  return { waited: () => waited }
}

const isDocument = ({ pathname, request }: { readonly pathname: string; readonly request: Request }): boolean =>
  request.isNavigationRequest() && new URL(request.url()).pathname === pathname

const recordDocuments = ({ page, pathname }: { readonly page: Page; readonly pathname: string }): Request[] => {
  const documents: Request[] = []
  page.on("request", (request) => {
    if (isDocument({ pathname, request })) {
      documents.push(request)
    }
  })

  return documents
}

const holdFirstEntry = async (page: Page): Promise<{ readonly entry: Promise<Route> }> => {
  const entry = Promise.withResolvers<Route>()
  let holding = true
  await page.route(ENTRY_CODE, async (route) => {
    if (holding) {
      holding = false
      entry.resolve(route)

      return
    }

    await route.fallback()
  })

  return { entry: entry.promise }
}

const openWithoutLayoutCode = async (page: Page): Promise<Route> => {
  const { entry } = await holdFirstEntry(page)
  await page.route(LAYOUT_CODE, (route) => route.abort())
  await page.goto(ROUTES.PRIVACY, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

  return entry
}

const respondNotFound = async (route: Route): Promise<void> => {
  await route.fulfill({ status: HTTP.STATUS.NOT_FOUND })
}

const removeBlogCode = async (page: Page): Promise<void> => {
  await page.route(BLOG_CODE, respondNotFound)
}

const removeBlogCodeUntilNextPageLoad = async (page: Page): Promise<void> => {
  let loadedAgain = false
  page.on("request", (request) => {
    loadedAgain ||= request.isNavigationRequest()
  })
  await page.route(BLOG_CODE, (route) => (loadedAgain ? route.fallback() : respondNotFound(route)))
}

const openHome = async (page: Page): Promise<Locator> => {
  await page.addInitScript(turnOnDataSaver)
  await page.goto(ROUTES.HOME, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  const appPage = new BasePage(page)
  await appPage.waitForAppReady()
  const header = page.getByRole("banner")
  await waitForHydration(header)

  return header.getByRole("link", { exact: true, name: "Blog" })
}

test.describe("a tab opened before a deploy", () => {
  test("lands on the page a visitor clicks when the deploy removed that page's code", async ({ appPage, page }) => {
    const blogLink = await openHome(page)
    const documents = recordDocuments({ page, pathname: ROUTES.BLOG.INDEX })
    await removeBlogCodeUntilNextPageLoad(page)

    await blogLink.click()

    await expect(page).toHaveURL(ROUTES.BLOG.INDEX)
    await appPage.waitForAppReady()
    await expect(page.getByRole("heading", { level: 1, name: blog.index.title })).toBeVisible()
    await expect(page.getByRole("alert").filter({ hasText: errors.title })).toHaveCount(0)
    expect(documents).toHaveLength(1)
  })

  test("lands on the page after a hover failed to preload the removed code", async ({ appPage, page }) => {
    const blogLink = await openHome(page)
    const documents = recordDocuments({ page, pathname: ROUTES.BLOG.INDEX })
    await removeBlogCodeUntilNextPageLoad(page)
    const preload = page.waitForResponse((response) => BLOG_CODE.test(response.url()) && response.status() === HTTP.STATUS.NOT_FOUND)

    await blogLink.hover()
    await preload
    await expect(page).toHaveURL(ROUTES.HOME)
    expect(documents).toHaveLength(0)
    await blogLink.click()

    await expect(page).toHaveURL(ROUTES.BLOG.INDEX)
    await appPage.waitForAppReady()
    await expect(page.getByRole("heading", { level: 1, name: blog.index.title })).toBeVisible()
    expect(documents).toHaveLength(1)
  })

  test("shows the error page instead of loading the page again when its code is still missing", async ({ page }) => {
    const blogLink = await openHome(page)
    const documents = recordDocuments({ page, pathname: ROUTES.BLOG.INDEX })
    await removeBlogCode(page)

    await blogLink.click()

    await expect(page.getByRole("alert").filter({ hasText: errors.title })).toBeVisible()
    await expect(page).toHaveURL(ROUTES.BLOG.INDEX)
    expect(documents).toHaveLength(RELOADS_BEFORE_THE_ERROR_PAGE)
  })
})

test.describe("a visitor leaving a page", () => {
  test("waits for a visitor who began to leave before the page's code ran, and loads the page again once they stay", async ({ page }) => {
    const documents = recordDocuments({ page, pathname: ROUTES.PRIVACY })
    const entry = await openWithoutLayoutCode(page)

    await page.evaluate(() => {
      globalThis.dispatchEvent(new Event("beforeunload"))
    })
    await entry.continue()

    await expect(page.locator(DECIDING_ERROR)).toHaveAttribute("aria-busy", "true")
    expect(documents).toHaveLength(1)
    await page.unroute(LAYOUT_CODE)
    await page.keyboard.press("Shift")
    await expect(page.getByRole("heading", { level: 1, name: privacy.title })).toBeVisible()
    expect(documents).toHaveLength(2)
  })

  test("goes where they asked when they follow a link before the page's code ran", async ({ browserName, page }) => {
    const documents = recordDocuments({ page, pathname: ROUTES.PRIVACY })
    const { waited } = await recordWaitingError({ page })
    const entry = await openWithoutLayoutCode(page)
    const departing = Promise.withResolvers<void>()
    const departed = Promise.withResolvers<void>()
    await page.route(`**${ROUTES.BLOG.INDEX}`, async (route) => {
      departing.resolve()
      await departed.promise
      await route.continue()
    })

    const leaving = page.getByRole("banner").getByRole("link", { exact: true, name: "Blog" }).click()
    await departing.promise
    await entry.continue()
    const cancelled = (): boolean => entry.request().failure()?.errorText.includes(CANCELLED_LOAD) === true
    await expect.poll(browserName === WEBKIT ? cancelled : waited).toBe(true)

    departed.resolve()
    await leaving

    await expect(page.getByRole("heading", { level: 1, name: blog.index.title })).toBeVisible()
    await expect(page).toHaveURL(ROUTES.BLOG.INDEX)
    expect(documents).toHaveLength(1)
  })

  test("goes where they asked when leaving cancels the code the page still loads", async ({ appPage, page }) => {
    const lessons = recordDocuments({ page, pathname: LESSON })
    const code = Promise.withResolvers<Route>()
    await page.route(LESSON_CODE, (route) => {
      code.resolve(route)
    })
    await page.goto(LESSON, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await appPage.leaveWhileLoading({ destination: ROUTES.PRIVACY, loading: await code.promise })

    await expect(page).toHaveURL(ROUTES.PRIVACY)
    expect(lessons).toHaveLength(1)
  })

  test("goes where they asked when the page finishes loading after they began to leave it", async ({ appPage, browserName, page }) => {
    test
      .info()
      .skip(
        browserName !== WEBKIT,
        "WebKit, where the browser suite saw it, fires the load event of a page that the visitor has begun to leave",
      )
    const lessons = recordDocuments({ page, pathname: LESSON })
    await page.addInitScript(markWaitingForVisitor, WAITING_FOR_VISITOR_KEY)
    const code = Promise.withResolvers<Route>()
    await page.route(LESSON_CODE, (route) => {
      code.resolve(route)
    })
    await page.goto(LESSON, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await appPage.leaveWhileLoading({
      destination: ROUTES.PRIVACY,
      loading: await code.promise,

      whileLeaving: async () => {
        await page.unroute(LESSON_CODE)
        await waitUntilWaitingForVisitor(page)
        await page.evaluate(() => {
          globalThis.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }))
        })
      },
    })

    await expect(page).toHaveURL(ROUTES.PRIVACY)
    expect(lessons).toHaveLength(1)
  })
})
