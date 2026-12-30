import type { APIRequestContext, BrowserContext, Page } from "@playwright/test"

import type { User } from "~/src/modules/user/user.types"

import { TEST_ADMIN, TEST_PASSWORD, TWO_FACTOR_TEST_EMAILS } from "~/e2e/data/accounts"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { clientHeaders } from "~/e2e/fixtures/address"
import { test as base, expect } from "~/e2e/fixtures/test"
import { completeTwoFactorThroughTheApi } from "~/e2e/fixtures/two-factor"
import { AuthPage } from "~/e2e/pages/auth-page"
import { ROUTES } from "~/src/routes"

const COOKIE_CACHE = /\.session_data$/u

interface ApiSession {
  readonly origin: string
  readonly request: APIRequestContext
}

export const ADMIN_HOME = /\/admin\/?$/u

export const expireCookieCache = async (context: BrowserContext): Promise<void> => {
  await context.clearCookies({ name: COOKIE_CACHE })
}

export const signInAsAdmin = async (page: Page): Promise<void> => {
  const authPage = new AuthPage(page)
  await authPage.signIn(TEST_ADMIN.email)
  await expect(page).toHaveURL(ADMIN_HOME)
  await authPage.waitForAppReady()
}

export const signInThroughTheApi = async ({
  email,
  origin,
  request,
}: ApiSession & { readonly email: User["select"]["email"] }): Promise<void> => {
  const signedIn = await request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`, {
    data: { email, password: TEST_PASSWORD },
    headers: { ...clientHeaders(), Origin: origin },
  })
  expect(signedIn.ok()).toBe(true)
  if (TWO_FACTOR_TEST_EMAILS.includes(email)) {
    await completeTwoFactorThroughTheApi({ origin, request })
  }
}

export const signOutThroughTheApi = async ({ origin, request }: ApiSession): Promise<void> => {
  const signedOut = await request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_OUT}`, { data: {}, headers: { Origin: origin } })
  expect(signedOut.ok()).toBe(true)
}

export const readSession = async (request: APIRequestContext) => {
  const response = await request.get(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.GET_SESSION}`)

  return e2eZodSchemas.record.nullable().parse(await response.json())
}

export const signedInUserId = async (page: Page): Promise<string> => e2eZodSchemas.signedUp.parse(await readSession(page.request)).user.id

export const test = base.extend<{ authPage: AuthPage }>({
  authPage: async ({ page }, runWith) => {
    await runWith(new AuthPage(page))
  },
})

export { expect } from "~/e2e/fixtures/test"
