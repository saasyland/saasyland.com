import { type BrowserContext, type Locator, type Page, type Response, type Route, expect } from "@playwright/test"
import type { AnyRouter } from "@tanstack/react-router"

export const APP_NAVIGATION_WAIT_UNTIL = "domcontentloaded" as const

export const RENDERED_LOCATION_KEY = "__e2eRenderedLocation"

const REACT_FIBER_KEY_PREFIX = "__reactFiber$"

const APP_READY_TIMEOUT_MS = 30_000

export const recordRenderedLocations = (key: string): void => {
  let router: AnyRouter | undefined
  Object.defineProperty(window, "__TSR_ROUTER__", {
    configurable: true,
    get: () => router,
    set: (created: AnyRouter) => {
      router = created
      created.subscribe("onRendered", ({ toLocation }) => {
        Reflect.set(window, key, toLocation.publicHref)
      })
    },
  })
}

const MACOS = "darwin"
const WEBKIT = "webkit"

export const tabToLinksKey = (browserName: string): string => (browserName === WEBKIT && process.platform === MACOS ? "Alt+Tab" : "Tab")

export const turnOnDataSaver = (): void => {
  Object.defineProperty(Navigator.prototype, "connection", { configurable: true, get: () => ({ saveData: true }) })
}

export class BasePage {
  protected readonly page: Page

  constructor(page: Page) {
    this.page = page
  }

  protected async open(path: string): Promise<void> {
    await this.page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await this.waitForAppReady()
  }

  async waitForAppReady(): Promise<void> {
    await this.page.locator("body").waitFor({ state: "visible" })
    await this.waitForRender()
  }

  async leaveWhileLoading(loading: Route, destination: string, whileLeaving = async (): Promise<void> => {}): Promise<void> {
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
    await whileLeaving()
    departed.resolve()
    await leaving
  }

  async waitForHydration(element: Locator): Promise<void> {
    await expect
      .poll(
        async () =>
          element.evaluate(
            (root, prefix) => [root, ...root.querySelectorAll("*")].every((node) => Object.keys(node).some((key) => key.startsWith(prefix))),
            REACT_FIBER_KEY_PREFIX,
          ),
        { timeout: APP_READY_TIMEOUT_MS },
      )
      .toBe(true)
  }

  async waitForHydratedElement(element: Locator): Promise<void> {
    await expect
      .poll(async () => element.evaluate((node, prefix) => Object.keys(node).some((key) => key.startsWith(prefix)), REACT_FIBER_KEY_PREFIX), {
        timeout: APP_READY_TIMEOUT_MS,
      })
      .toBe(true)
  }

  async watchForText(text: string): Promise<() => Promise<boolean>> {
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

    return async () => this.page.evaluate((key) => Reflect.get(globalThis, key) === true, marker)
  }

  private async waitForRender(): Promise<void> {
    const started = Date.now()
    try {
      await this.page.waitForFunction(
        (key) =>
          Reflect.get(window, key) === `${location.pathname}${location.search}${location.hash}` &&
          [...document.querySelectorAll('div[id^="S:"]')].every((node) => globalThis.getComputedStyle(node).display !== "none"),
        RENDERED_LOCATION_KEY,
        { timeout: APP_READY_TIMEOUT_MS },
      )
    } catch (error) {
      const state = await this.page
        .evaluate(async (key) => {
          const frames = await new Promise<number>((resolve) => {
            let count = 0
            const tick = (): void => {
              count += 1
              requestAnimationFrame(tick)
            }
            requestAnimationFrame(tick)
            setTimeout(() => {
              resolve(count)
            }, 1000)
          })
          const batch: unknown = Reflect.get(window, "$RB")
          return JSON.stringify({
            batch: Array.isArray(batch) ? batch.length : "none",
            bodyText: document.body.innerText.length,
            focus: document.hasFocus(),
            fonts: document.fonts.status,
            framesInOneSecond: frames,
            hiddenSegments: [...document.querySelectorAll('div[id^="S:"]')].map((node) => `${node.id}:${globalThis.getComputedStyle(node).display}`),
            href: `${location.pathname}${location.search}${location.hash}`,
            lastReveal: typeof Reflect.get(window, "$RT"),
            readyState: document.readyState,
            rendered: String(Reflect.get(window, key)),
            router: Reflect.get(window, "__TSR_ROUTER__") !== undefined,
            visibility: document.visibilityState,
          })
        }, RENDERED_LOCATION_KEY)
        .catch((failure: unknown) => `evaluate failed: ${String(failure)}`)
      throw new Error(`waitForRender gave up after ${String(Date.now() - started)} ms; page state ${state}; ${String(error)}`)
    }
  }
}

export const openInNewTab = async (context: BrowserContext, path: string): Promise<{ response: Response | null; tab: Page }> => {
  const tab = await context.newPage()
  const response = await tab.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await new BasePage(tab).waitForAppReady()
  return { response, tab }
}
