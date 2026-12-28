import { type APIRequestContext, type Page, request as requests } from "@playwright/test"

import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expectVerificationEmail } from "~/e2e/fixtures/emails"
import { expect } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

export const BUYER_NAME = "Test Buyer"
export const BUYER_PASSWORD = "StrongPassword123!"

const signUp = async ({ origin, request }: { readonly origin: string; readonly request: APIRequestContext }): Promise<E2e["buyer"]> => {
  const email = `buyer.${crypto.randomUUID()}@example.test`
  const response = await request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_UP_EMAIL}`, {
    data: { email, name: BUYER_NAME, password: BUYER_PASSWORD },
    headers: { ...clientHeaders(), origin },
  })
  expect(response.ok()).toBe(true)

  return { email, userId: e2eZodSchemas.signedUp.parse(await response.json()).user.id }
}

export const signUpBuyer = async (origin: string): Promise<E2e["buyer"]> => {
  await using request = await requests.newContext({ baseURL: origin })

  return await signUp({ origin, request })
}

export const signUpVerifiedBuyer = async ({
  origin,
  page,
  request,
}: {
  readonly origin: string
  readonly page: Page
  readonly request: APIRequestContext
}): Promise<E2e["buyer"]> => {
  await page.setExtraHTTPHeaders(clientHeaders())
  const buyer = await signUp({ origin, request: page.request })
  const link = await expectVerificationEmail({ recipient: buyer.email, request })
  await page.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

  return buyer
}
