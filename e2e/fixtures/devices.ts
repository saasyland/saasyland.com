import type { Page } from "@playwright/test"

import type { User } from "~/src/modules/user/user.types"

import { TEST_PASSWORD } from "~/e2e/data/accounts"
import type { E2e } from "~/e2e/e2e.types"
import { expect, expireCookieCache } from "~/e2e/fixtures/auth"
import { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, ROUTER_RECORD, recordRouter } from "~/e2e/pages/base-page"

export const FIREFOX_ON_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0"
export const SAFARI_ON_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1"

const SIGN_IN_PAGE = /\/auth\/sign-in/u

export const openDevice = async ({ browser, contextOptions = {} }: E2e["newDevice"]): Promise<E2e["device"]> => {
  const context = await browser.newContext(contextOptions)
  await context.addInitScript(recordRouter, ROUTER_RECORD)
  const page = await context.newPage()

  return {
    [Symbol.asyncDispose]: () => context.close(),
    authPage: new AuthPage(page),
    context,
    page,
  }
}

export const openSignedInDevice = async ({
  email,
  password = TEST_PASSWORD,
  ...device
}: E2e["newDevice"] & { readonly email: User["select"]["email"]; readonly password?: string }): Promise<E2e["device"]> => {
  const opened = await openDevice(device)
  await opened.authPage.submitSignIn({ email, password })

  return opened
}

export const expectSignedOut = async ({ page, path }: { readonly page: Page; readonly path: string }): Promise<void> => {
  await expireCookieCache(page.context())
  await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(SIGN_IN_PAGE)
}
