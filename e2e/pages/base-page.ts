import type { BrowserContext, Page, Response, Route } from "@playwright/test"
import type { AnyRouter } from "@tanstack/react-router"

import { PRELOAD } from "~/src/modules/_core/constants/preload"

export const APP_NAVIGATION_WAIT_UNTIL = "domcontentloaded" as const

export const ROUTER_RECORD = {
  LOCATION: "__e2eRenderedLocation",
  PRELOADED_PAGES: "__e2ePreloadedPages",
} as const

const APP_READY_TIMEOUT_MS = 30_000

// React's queue of boundaries to reveal: https://github.com/facebook/react/blob/v19.3.1/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteBoundary.js#L8
const REACT_REVEAL_QUEUE = "$RB"

export const recordRouter = ({ LOCATION, PRELOADED_PAGES }: typeof ROUTER_RECORD): void => {
  const created: { router?: AnyRouter } = {}
  const pages: string[] = []
  Reflect.set(globalThis, PRELOADED_PAGES, pages)
  Object.defineProperty(globalThis, "__TSR_ROUTER__", {
    configurable: true,
    get: () => created.router,

    set: (router: AnyRouter) => {
      created.router = router
      router.subscribe("onRendered", ({ toLocation }) => {
        Reflect.set(globalThis, LOCATION, toLocation.publicHref)
      })
      const { preloadRoute } = router
      router.preloadRoute = async (options) => {
        const loading = preloadRoute(options)
        const matches = (await loading) ?? []

        if (matches.every(({ status }) => status === "success")) {
          pages.push(...matches.slice(-1).map(({ pathname }) => pathname.replace(/(?<=.)\/$/u, "")))
        }

        return loading
      }
    },
  })
}

const MACOS = "darwin"
const WEBKIT = "webkit"

export const tabToLinksKey = (browserName: string): string => (browserName === WEBKIT && process.platform === MACOS ? "Alt+Tab" : "Tab")

export const watchPreloads = async (page: Page) => {
  const preloads = await page.evaluateHandle(() => {
    const { __TSR_ROUTER__: router } = globalThis.window
    if (router) {
      const started: Promise<unknown>[] = []
      const { loadRouteChunk, preloadRoute } = router
      router.loadRouteChunk = (route) => {
        const loading = Promise.resolve(loadRouteChunk(route))
        started.push(loading)

        return loading
      }
      router.preloadRoute = (options) => {
        const loading = preloadRoute(options)
        started.push(loading)

        return loading
      }

      return started
    }

    throw new Error("The page has no router to watch")
  })

  return {
    count: () => preloads.evaluate(({ length }) => length),

    finished: () =>
      preloads.evaluate(async (started) => {
        await Promise.all(started)
      }),

    pagesSinceOpen: () => page.evaluate((key): unknown => Reflect.get(globalThis, key), ROUTER_RECORD.PRELOADED_PAGES),
  }
}

export const waitUntilIdle = async (page: Page): Promise<void> => {
  await page.waitForLoadState("load")
  await page.evaluate(async (fallbackMs) => {
    const idle = Promise.withResolvers<void>()
    const settle = (): void => {
      idle.resolve()
    }
    if ("requestIdleCallback" in globalThis) {
      requestIdleCallback(settle)
    } else {
      setTimeout(settle, fallbackMs)
    }

    await idle.promise
  }, PRELOAD.IDLE_FALLBACK_DELAY_MS)
}

export const turnOnDataSaver = (): void => {
  Object.defineProperty(Navigator.prototype, "connection", { configurable: true, get: () => ({ saveData: true }) })
}

export class BasePage {
  protected readonly page: Page

  public constructor(page: Page) {
    this.page = page
  }

  public async open(path: string): Promise<Response | null> {
    const response = await this.page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await this.waitForAppReady()

    return response
  }

  public async waitForAppReady(): Promise<void> {
    await this.page.locator("body").waitFor({ state: "visible" })
    await this.waitForRender()
  }

  public async leaveWhileLoading({
    destination,
    loading,
    whileLeaving,
  }: {
    readonly destination: string
    readonly loading: Route
    readonly whileLeaving?: () => Promise<void>
  }): Promise<void> {
    const departing = Promise.withResolvers<void>()
    const departed = Promise.withResolvers<void>()
    await this.page.route(`**${destination}`, async (route) => {
      departing.resolve()
      await departed.promise
      await route.continue()
    })
    const leaving = this.page.goto(destination, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await departing.promise
    await loading.abort()
    await whileLeaving?.()
    departed.resolve()
    await leaving
  }

  public async watchForText(text: string): Promise<() => Promise<boolean>> {
    const marker = `__sawText:${text}`
    await this.page.evaluate(
      ([key, watched]) => {
        const look = () => {
          if (document.body.textContent.includes(watched)) {
            Reflect.set(globalThis, key, true)
          }
        }
        look()
        new MutationObserver(look).observe(document.body, { characterData: true, childList: true, subtree: true })
      },
      [marker, text] as const,
    )

    return () => this.page.evaluate((key) => Reflect.get(globalThis, key) === true, marker)
  }

  private async waitForRender(): Promise<void> {
    await this.page.waitForFunction(
      ({ key, revealQueue }) => {
        const pending: unknown = Reflect.get(globalThis, revealQueue)
        const streamEnded = document.readyState !== "loading" && Array.isArray(pending) && pending.length === 0

        return (
          Reflect.get(globalThis, key) === `${location.pathname}${location.search}${location.hash}` &&
          [...document.querySelectorAll('div[id^="S:"]')].every(
            (node) => streamEnded || globalThis.getComputedStyle(node).display !== "none",
          )
        )
      },
      { key: ROUTER_RECORD.LOCATION, revealQueue: REACT_REVEAL_QUEUE },
      { timeout: APP_READY_TIMEOUT_MS },
    )
  }
}

export const openInNewTab = async ({
  context,
  path,
}: {
  readonly context: BrowserContext
  readonly path: string
}): Promise<{ response: Response | null; tab: Page }> => {
  const tab = await context.newPage()
  const response = await tab.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await new BasePage(tab).waitForAppReady()

  return { response, tab }
}
