import type { Browser, Page } from "@playwright/test"
import * as zod from "zod"

import { ROLE_CODES } from "../../src/integrations/better-auth/auth.roles"
import { LOCAL_SERVER_ORIGIN } from "../../src/data/local-server"
import { TEST_ACCOUNTS, TEST_PASSWORD } from "../data/accounts"
import { expect, test } from "../fixtures/auth"
import { expectVerificationEmail } from "../fixtures/emails"
import { AuthPage } from "../pages"
import { APP_NAVIGATION_WAIT_UNTIL, RENDERED_LOCATION_KEY, recordRenderedLocations } from "../pages/base-page"

const [admin] = TEST_ACCOUNTS

const ROUNDS = 16

const clientHeaders = (): Record<string, string> => ({ "CF-Connecting-IP": `2001:db8:${crypto.randomUUID().slice(0, 4)}::` })

const createdUserSchema = zod.object({ user: zod.object({ id: zod.string() }) })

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
  await context.addInitScript(recordRenderedLocations, RENDERED_LOCATION_KEY)
  return context.newPage()
}

for (let round = 0; round < ROUNDS; round++) {
  test(`diagnose a revoked device signing in again, round ${String(round)}`, async ({ authPage, baseURL, browser, browserName, page, request }) => {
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
    await device.context().close()
  })
}
