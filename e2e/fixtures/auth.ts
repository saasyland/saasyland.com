import type { BrowserContext } from "@playwright/test"

import { AuthPage } from "../pages"
import { test as base } from "./test"

const COOKIE_CACHE = /\.session_data$/u

export const expireCookieCache = async (context: BrowserContext): Promise<void> => {
  await context.clearCookies({ name: COOKIE_CACHE })
}

export const test = base.extend<{ authPage: AuthPage }>({
  authPage: async ({ page }, runWith) => {
    await runWith(new AuthPage(page))
  },
})

export { expect } from "./test"
