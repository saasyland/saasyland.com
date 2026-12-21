import type { APIRequestContext } from "@playwright/test"
import * as zod from "zod"

import { TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect } from "~/e2e/fixtures/test"
import { totpCode } from "~/e2e/fixtures/totp"
import { ROUTES } from "~/src/routes"

const TWO_FACTOR_VERIFY_TOTP = "/two-factor/verify-totp"

const turnedOnSchema = zod.object({ enabled: zod.literal(1) })

export const turnOnTestTwoFactor = async ({
  email,
  request,
}: {
  readonly email: string
  readonly request: APIRequestContext
}): Promise<void> => {
  const response = await request.get("/__test/two-factor/turn-on", { params: { email } })
  expect(response.ok()).toBe(true)
  turnedOnSchema.parse(await response.json())
}

export const completeTwoFactorThroughTheApi = async ({
  origin,
  request,
}: {
  readonly origin: string
  readonly request: APIRequestContext
}): Promise<void> => {
  const verified = await request.post(`${ROUTES.API.AUTH.BASE}${TWO_FACTOR_VERIFY_TOTP}`, {
    data: { code: totpCode({ secret: TEST_TWO_FACTOR_SECRET }) },
    headers: { ...clientHeaders(), Origin: origin },
  })
  expect(verified.ok()).toBe(true)
}
