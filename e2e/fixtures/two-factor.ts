import type { APIRequestContext } from "@playwright/test"
import * as zod from "zod"

import { ROUTES } from "~/src/routes"
import { TEST_PASSWORD, TEST_TWO_FACTOR_SECRET, TWO_FACTOR_TEST_EMAILS } from "~/e2e/data/accounts"
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"
import { expect } from "~/e2e/fixtures/test"
import { totpCode } from "~/e2e/fixtures/totp"

const TWO_FACTOR_VERIFY_TOTP = "/two-factor/verify-totp"

const turnedOnSchema = zod.object({ enabled: zod.literal(1) })

export const turnOnTestTwoFactor = async ({ email, request }: { readonly email: string; readonly request: APIRequestContext }): Promise<void> => {
  const response = await request.get("/__test/two-factor/turn-on", { params: { email } })
  expect(response.ok()).toBe(true)
  turnedOnSchema.parse(await response.json())
}

export const completeTwoFactorThroughTheApi = async ({ origin, request }: { readonly origin: string; readonly request: APIRequestContext }): Promise<void> => {
  const verified = await request.post(`${ROUTES.API.AUTH.BASE}${TWO_FACTOR_VERIFY_TOTP}`, {
    data: { code: totpCode({ secret: TEST_TWO_FACTOR_SECRET }) },
    headers: { [IP_ADDRESS_HEADER]: ownAddress(), Origin: origin },
  })
  expect(verified.ok()).toBe(true)
}

export const signInThroughTheApi = async ({ email, origin, request }: { readonly email: string; readonly origin: string; readonly request: APIRequestContext }): Promise<void> => {
  const signedIn = await request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`, {
    data: { email, password: TEST_PASSWORD },
    headers: { [IP_ADDRESS_HEADER]: ownAddress(), Origin: origin },
  })
  expect(signedIn.ok()).toBe(true)
  if (TWO_FACTOR_TEST_EMAILS.includes(email)) {
    await completeTwoFactorThroughTheApi({ request, origin })
  }
}
