import type { Browser, Page, TestInfo } from "@playwright/test"
import type { AnyRouter } from "@tanstack/react-router"
import * as zod from "zod"

import { ROLE_CODES } from "../../src/integrations/better-auth/auth.roles"
import { LOCAL_SERVER_ORIGIN } from "../../src/data/local-server"
import { TEST_ACCOUNTS, TEST_PASSWORD } from "../data/accounts"
import { expect, test } from "../fixtures/auth"
import { expectVerificationEmail } from "../fixtures/emails"
import { AuthPage } from "../pages"
import { APP_NAVIGATION_WAIT_UNTIL, RENDERED_LOCATION_KEY } from "../pages/base-page"

const [admin] = TEST_ACCOUNTS

const ROUNDS = 16

test.use({ trace: "on" })

const clientHeaders = (): Record<string, string> => ({ "CF-Connecting-IP": `2001:db8:${crypto.randomUUID().slice(0, 4)}::` })

const createdUserSchema = zod.object({ user: zod.object({ id: zod.string() }) })

interface Bootstrap {
  c: () => void
  h: () => void
  initialized?: boolean
}

const watchDocuments = (key: string): void => {
  const own = document
  const opened = String(Math.round(performance.timeOrigin) % 100_000)
  const note = (message: string): void => {
    try {
      sessionStorage.setItem(
        `diag:${String(Date.now())}:${String(Math.random()).slice(2, 6)}`,
        `${new URL(own.URL).pathname}${new URL(own.URL).search} [${opened}] ${message}${own.defaultView === null ? " FROM A LEFT DOCUMENT" : ""}`,
      )
    } catch {
      return
    }
  }
  note("starts")
  globalThis.addEventListener("beforeunload", () => {
    note("beforeunload")
  })
  globalThis.addEventListener("pagehide", () => {
    note("pagehide")
  })
  let bootstrap: Bootstrap | undefined
  Object.defineProperty(window, "$_TSR", {
    configurable: true,
    get: () => bootstrap,
    set: (created: Bootstrap) => {
      bootstrap = created
      const { c, h } = created
      created.h = function hydrated(this: Bootstrap) {
        note(`$_TSR.h() on ${this === bootstrap ? "its own" : "another"} bootstrap, initialized ${String(this.initialized)}`)
        h.call(this)
      }
      created.c = function cleanUp(this: Bootstrap) {
        c.call(this)
        if (Reflect.get(window, "$_TSR") === undefined) {
          note("$_TSR deleted")
        }
      }
    },
  })
  let router: AnyRouter | undefined
  Object.defineProperty(window, "__TSR_ROUTER__", {
    configurable: true,
    get: () => router,
    set: (created: AnyRouter) => {
      router = created
      const navigate = created.navigate.bind(created)
      Reflect.set(created, "navigate", async (options: Parameters<typeof navigate>[0]) => {
        note(`router.navigate ${JSON.stringify(options)}`)
        return navigate(options)
      })
      created.subscribe("onBeforeNavigate", ({ toLocation }) => {
        note(`onBeforeNavigate ${toLocation.publicHref}`)
      })
      created.subscribe("onRendered", ({ toLocation }) => {
        note(`onRendered ${toLocation.publicHref}`)
        Reflect.set(window, key, toLocation.publicHref)
      })
    },
  })
}

const attachDocumentLog = async (page: Page, testInfo: TestInfo): Promise<void> => {
  const read = async (): Promise<string> =>
    page.evaluate(() =>
      Object.entries(sessionStorage)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([name, value]) => `${name.startsWith("diag:") ? name.split(":")[1] ?? "" : name} ${value}`)
        .join("\n"),
    )
  const log = await read().catch(async () => {
    await page.waitForLoadState("domcontentloaded").catch(() => undefined)
    return read().catch((error: unknown) => `could not read: ${String(error)}`)
  })
  await testInfo.attach("documents", { body: log, contentType: "text/plain" })
}

const signInWith = async (page: Page, email: string): Promise<void> => {
  const authPage = new AuthPage(page)
  await page.setExtraHTTPHeaders(clientHeaders())
  await authPage.gotoSignIn()
  await authPage.emailField().fill(email)
  await authPage.passwordField().fill(TEST_PASSWORD)
  await authPage.signInSubmitButton().click()
}

const openDevice = async (browser: Browser, baseURL: string | undefined): Promise<Page> => {
  const context = await browser.newContext(baseURL === undefined ? {} : { baseURL })
  await context.addInitScript(watchDocuments, RENDERED_LOCATION_KEY)
  return context.newPage()
}

for (let round = 0; round < ROUNDS; round++) {
  test(`diagnose a revoked device signing in again, round ${String(round)}`, async ({ authPage, baseURL, browser, browserName, page, request }, testInfo) => {
    test.skip(browserName !== "webkit", "WebKit only")
    const origin = baseURL ?? LOCAL_SERVER_ORIGIN
    await authPage.signIn(admin.email)
    await expect(page).toHaveURL(/\/admin\/?$/u)
    await authPage.waitForAppReady()
    const email = `managed.${crypto.randomUUID()}@example.test`
    const created = await page.request.post("/api/auth/admin/create-user", {
      data: { email, name: "Diagnosed Customer", password: TEST_PASSWORD, role: ROLE_CODES.CUSTOMER },
      headers: { ...clientHeaders(), Origin: origin },
    })
    const { id } = createdUserSchema.parse(await created.json()).user
    const device = await openDevice(browser, baseURL)
    try {
      await signInWith(device, email)
      await expect(device).toHaveURL(/\/auth\/verify-email\?.*unverified=true/u)
      await new AuthPage(device).waitForAppReady()
      await device.goto((await expectVerificationEmail(request, email)).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(device).toHaveURL(/\/app\/?$/u)
      const banned = await page.request.post("/api/auth/admin/ban-user", { data: { userId: id }, headers: { ...clientHeaders(), Origin: origin } })
      expect(banned.ok()).toBe(true)
      await device.goto("/app", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(device).toHaveURL(/\/auth\/sign-in/u)
      await signInWith(device, email)
      await expect(device).toHaveURL(/\/auth\/sign-in/u)
    } finally {
      await attachDocumentLog(device, testInfo)
      await device.context().close()
    }
  })
}
