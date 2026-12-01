import type { Locator, Page, Request, Route } from "@playwright/test"

import errors from "../../messages/en-US/errors.global.json" with { type: "json" }
import blog from "../../messages/en-US/pages.blog.json" with { type: "json" }
import { HTTP_STATUS } from "../../src/modules/_core/constants/api"
import { ROUTES } from "../../src/routes"
import { TEST_COURSE, TEST_LESSONS } from "../data/courses"
import { expect, test } from "../fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage, turnOnDataSaver } from "../pages/base-page"

const BLOG_CODE = /\/assets\/_site\._marketing\.blog[.-][\w.-]+\.js$/u

const LESSON_CODE = /\/assets\/_site\._marketing\.courses\._course\._lesson-[\w-]+\.js$/u

const [freeLesson] = TEST_LESSONS

const LESSON = `${ROUTES.COURSES}/${TEST_COURSE.slug}/${freeLesson.slug}`

const RELOADS_BEFORE_THE_ERROR_PAGE = 2

const WEBKIT = "webkit"

const WAITING_FOR_VISITOR_KEY = "__e2eWaitingForVisitor"

const markWaitingForVisitor = (key: string): void => {
  let leaving = false
  const waiting = Promise.withResolvers<void>()
  Reflect.set(globalThis, key, waiting.promise)
  globalThis.addEventListener("beforeunload", () => {
    leaving = true
  })
  const listen = EventTarget.prototype.addEventListener
  EventTarget.prototype.addEventListener = function (this: EventTarget, ...listener: Parameters<EventTarget["addEventListener"]>) {
    if (leaving && this === globalThis && listener[0] === "pageshow") {
      waiting.resolve()
    }
    Reflect.apply(listen, this, listener)
  }
}

const LEAVE_LOG_KEY = "__e2eLeaveLog"

const recordLeaving = (key: string): void => {
  const log: string[] = []
  Reflect.set(globalThis, key, log)
  const note = (message: string): void => {
    log.push(`${String(Math.round(performance.now()))} ${message}`)
  }
  for (const type of ["beforeunload", "pagehide", "load"]) {
    globalThis.addEventListener(type, () => {
      note(type)
    })
  }
  globalThis.addEventListener("pageshow", (event) => {
    note(`pageshow persisted ${String(event.persisted)}`)
  })
  document.addEventListener("readystatechange", () => {
    note(`readyState ${document.readyState}`)
  })
  globalThis.addEventListener("vite:preloadError", (event) => {
    note(`vite:preloadError ${String(Reflect.get(event, "payload"))}`)
  })
  globalThis.addEventListener("error", (event) => {
    note(`error ${event.message}`)
  })
  globalThis.addEventListener("unhandledrejection", (event) => {
    note(`unhandledrejection ${String(event.reason)}`)
  })
  const listen = EventTarget.prototype.addEventListener
  EventTarget.prototype.addEventListener = function (this: EventTarget, ...listener: Parameters<EventTarget["addEventListener"]>) {
    if (this === globalThis && ["keydown", "pageshow", "pointerdown"].includes(listener[0])) {
      note(`listen ${listener[0]} ${new Error("listen").stack?.split("\n").slice(1, 3).join(" < ") ?? ""}`)
    }
    Reflect.apply(listen, this, listener)
  }
}

const ROUNDS = 20

const isDocument = (request: Request, pathname: string): boolean =>
  request.isNavigationRequest() && new URL(request.url()).pathname === pathname

const recordDocuments = (page: Page, pathname: string): Request[] => {
  const documents: Request[] = []
  page.on("request", (request) => {
    if (isDocument(request, pathname)) {
      documents.push(request)
    }
  })
  return documents
}

test.describe('diagnose', () => {
  for (let round = 0; round < ROUNDS; round++) {
  test(`diagnose leaving while the lesson loads, round ${String(round)}`, async ({ appPage, browserName, page }, testInfo) => {
      test.skip(browserName !== WEBKIT, "WebKit, where the browser suite saw it, fires the load event of a page that the visitor has begun to leave")
      const lessons = recordDocuments(page, LESSON)
      await page.addInitScript(markWaitingForVisitor, WAITING_FOR_VISITOR_KEY)
      await page.addInitScript(recordLeaving, LEAVE_LOG_KEY)
      const started = Date.now()
      const steps: string[] = []
      const step = (message: string): void => {
        steps.push(`${String(Date.now() - started)} ${message}`)
      }
      page.on("request", (request) => {
        if ((request.url().split("/").pop() ?? "").startsWith("_")) step(`request ${request.url().split("/").pop() ?? ""}`)
      })
      page.on("requestfailed", (request) => {
        if ((request.url().split("/").pop() ?? "").startsWith("_")) step(`failed ${request.url().split("/").pop() ?? ""} ${request.failure()?.errorText ?? ""}`)
      })
      const code = Promise.withResolvers<Route>()
      await page.route(LESSON_CODE, (route) => {
        code.resolve(route)
      })
      await page.goto(LESSON, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

      const held = await code.promise
      step(`held ${held.request().url().split("/").pop() ?? ""}`)
      await appPage.leaveWhileLoading(held, ROUTES.PRIVACY, async () => {
        step("left and aborted the lesson code")
        await page.unroute(LESSON_CODE)
        const waited = await page.evaluate(async (key) => {
          const waiting: unknown = Reflect.get(globalThis, key)
          if (!(waiting instanceof Promise)) {
            return "NO PROMISE"
          }
          return Promise.race([
            waiting.then(() => "waiting for the visitor"),
            new Promise<string>((resolve) => {
              setTimeout(() => {
                resolve("NEVER WAITED FOR THE VISITOR")
              }, 15_000)
            }),
          ])
        }, WAITING_FOR_VISITOR_KEY)
        step(waited)
        const pageLog = await page.evaluate((key) => {
          const router: unknown = Reflect.get(globalThis, "__TSR_ROUTER__")
          const tsr: unknown = Reflect.get(globalThis, "$_TSR")
          const read = (value: unknown, path: string[]): unknown => path.reduce<unknown>((current, name) => (typeof current === "object" && current !== null ? Reflect.get(current, name) : undefined), value)
          const matches = read(router, ["stores", "matches"])
          const status = read(router, ["stores", "status"])
          const get = (store: unknown): unknown => (typeof store === "object" && store !== null && typeof Reflect.get(store, "get") === "function" ? Reflect.apply(Reflect.get(store, "get"), store, []) : undefined)
          return JSON.stringify({
            log: Reflect.get(globalThis, key),
            matches: (get(matches) as { routeId: string; status: string }[] | undefined)?.map((match) => `${match.routeId}:${match.status}`),
            readyState: document.readyState,
            router: router !== undefined,
            status: get(status),
            tsr: typeof tsr === "object" && tsr !== null ? { hydrated: Reflect.get(tsr, "hydrated"), initialized: Reflect.get(tsr, "initialized"), streamEnded: Reflect.get(tsr, "streamEnded") } : "gone",
          })
        }, LEAVE_LOG_KEY)
        await testInfo.attach("leaving", { body: `${steps.join("\n")}\n${pageLog}`, contentType: "text/plain" })
        await page.evaluate(() => {
          globalThis.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }))
        })
      })

      await expect(page).toHaveURL(ROUTES.PRIVACY)
      expect(lessons).toHaveLength(1)
    })  }
})
