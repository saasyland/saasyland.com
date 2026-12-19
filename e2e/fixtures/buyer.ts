import { type APIRequestContext, type Page, request as requests } from "@playwright/test"
import * as zod from "zod"

import { ROUTES } from "~/src/routes"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { expectVerificationEmail } from "~/e2e/fixtures/emails"
import { expect } from "~/e2e/fixtures/test"
import { clientHeaders } from "~/e2e/fixtures/address"

export const BUYER_NAME = "Test Buyer"
export const BUYER_PASSWORD = "StrongPassword123!"

const signedUpSchema = zod.object({ user: zod.object({ id: zod.string() }) })

export interface Buyer {
  readonly email: string
  readonly userId: string
}

const signUp = async ({ origin, request }: { readonly origin: string; readonly request: APIRequestContext }): Promise<Buyer> => {
  const email = `buyer.${crypto.randomUUID()}@example.test`
  const response = await request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_UP_EMAIL}`, {
    data: { email, name: BUYER_NAME, password: BUYER_PASSWORD },
    headers: { ...clientHeaders(), origin },
  })
  expect(response.ok()).toBe(true)

  return { email, userId: signedUpSchema.parse(await response.json()).user.id }
}

export const signUpBuyer = async (origin: string): Promise<Buyer> => {
  const request = await requests.newContext({ baseURL: origin })

  try {
    return await signUp({ origin, request })
  } finally {
    await request.dispose()
  }
}

export const signUpVerifiedBuyer = async ({ origin, page, request }: { readonly origin: string; readonly page: Page; readonly request: APIRequestContext }): Promise<Buyer> => {
  await page.setExtraHTTPHeaders(clientHeaders())
  const buyer = await signUp({ request: page.request, origin })
  await page.goto((await expectVerificationEmail({ request, recipient: buyer.email })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

  return buyer
}
