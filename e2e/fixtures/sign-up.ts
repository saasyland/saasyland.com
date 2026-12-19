import type { APIRequestContext, Page } from "@playwright/test"
import * as zod from "zod"

import type { AuthPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"
import { expectVerificationEmail } from "~/e2e/fixtures/emails"
import { expect } from "~/e2e/fixtures/test"

export const SIGN_UP_PASSWORD = "StrongPassword123!"

const sessionSchema = zod.object({ user: zod.object({ id: zod.string() }) })

interface SignUpScope {
  readonly authPage: AuthPage
  readonly page: Page
  readonly request: APIRequestContext
}

export const signUpAndVerify = async ({ authPage, page, request }: SignUpScope): Promise<{ email: string; userId: string }> => {
  await page.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })
  const email = `learner.${crypto.randomUUID()}@example.test`
  await authPage.signUp(email, SIGN_UP_PASSWORD)
  await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
  await page.goto((await expectVerificationEmail({ request, recipient: email })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).not.toHaveURL(/\/auth\//u)
  const session = sessionSchema.parse(await (await page.request.get("/api/auth/get-session")).json())

  return { email, userId: session.user.id }
}
