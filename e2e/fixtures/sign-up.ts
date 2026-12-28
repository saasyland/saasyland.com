import type { APIRequestContext, Page } from "@playwright/test"

import type { User } from "~/src/modules/user/user.types"

import { clientHeaders } from "~/e2e/fixtures/address"
import { signedInUserId } from "~/e2e/fixtures/auth"
import { expectVerificationEmail } from "~/e2e/fixtures/emails"
import { expect } from "~/e2e/fixtures/test"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

export const SIGN_UP_PASSWORD = "StrongPassword123!"

const UNVERIFIED_PAGE = /\/auth\/verify-email\?.*unverified=true/u

interface SignUpScope {
  readonly authPage: AuthPage
  readonly page: Page
  readonly request: APIRequestContext
}

export const signUpAndVerify = async ({
  authPage,
  page,
  request,
}: SignUpScope): Promise<{ email: User["select"]["email"]; userId: User["select"]["id"] }> => {
  await page.setExtraHTTPHeaders(clientHeaders())
  const email = `learner.${crypto.randomUUID()}@example.test`
  await authPage.signUp({ email, password: SIGN_UP_PASSWORD })
  await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
  const link = await expectVerificationEmail({ recipient: email, request })
  await page.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).not.toHaveURL(/\/auth\//u)
  const userId = await signedInUserId(page)

  return { email, userId }
}

export const confirmAfterSignIn = async ({
  authPage,
  email,
  page,
  request,
}: SignUpScope & { readonly email: User["select"]["email"] }): Promise<void> => {
  await expect(page).toHaveURL(UNVERIFIED_PAGE)
  await authPage.waitForAppReady()
  const link = await expectVerificationEmail({ recipient: email, request })
  await page.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
}

export const signUpThroughTheApi = async ({
  email,
  origin,
  page,
  password,
  request,
}: Omit<SignUpScope, "authPage"> & {
  readonly email: User["select"]["email"]
  readonly origin: string
  readonly password: string
}): Promise<void> => {
  const signedUp = await page.request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_UP_EMAIL}`, {
    data: { email, name: "Test User", password },
    headers: { Origin: origin },
  })
  expect(signedUp.ok()).toBe(true)
  const link = await expectVerificationEmail({ recipient: email, request })
  const token = link.searchParams.get("token") ?? ""
  const verified = await page.request.get(ROUTES.API.AUTH.VERIFY_EMAIL, { params: { token } })
  expect(verified.ok()).toBe(true)
}
