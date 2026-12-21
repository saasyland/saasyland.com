import { type BrowserContext, type Page, type Response, type Route } from "@playwright/test"
import type { AnyRouter } from "@tanstack/react-router"

export const APP_NAVIGATION_WAIT_UNTIL = "domcontentloaded" as const

export const RENDERED_LOCATION_KEY = "__e2eRenderedLocation"

const APP_READY_TIMEOUT_MS = 30_000

// React's queue of boundaries to reveal: https://github.com/facebook/react/blob/v19.3.1/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteBoundary.js#L8
const REACT_REVEAL_QUEUE = "$RB"

export const recordRenderedLocations = (key: string): void => {
  const created: { router?: AnyRouter } = {}
  Object.defineProperty(globalThis, "__TSR_ROUTER__", {
    configurable: true,
    get: () => created.router,

    set: (router: AnyRouter) => {
      created.router = router
      router.subscribe("onRendered", ({ toLocation }) => {
        Reflect.set(globalThis, key, toLocation.publicHref)
      })
    },
  })
}

const MACOS = "darwin"
const WEBKIT = "webkit"

export const tabToLinksKey = (browserName: string): string => (browserName === WEBKIT && process.platform === MACOS ? "Alt+Tab" : "Tab")

export const isPreloaded = ({ page, to }: { readonly page: Page; readonly to: string }): Promise<boolean> =>
  page.evaluate((path) => {
    const { __TSR_ROUTER__: router } = globalThis.window
    if (!router) {
      return false
    }

    const { pathname, search } = router.buildLocation({ to: path })

    return router.matchRoutes(pathname, search).every(({ status }) => status === "success")
  }, to)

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
      { key: RENDERED_LOCATION_KEY, revealQueue: REACT_REVEAL_QUEUE },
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
