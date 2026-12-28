import type { APIRequestContext } from "@playwright/test"

import type { User } from "~/src/modules/user/user.types"

import { TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect } from "~/e2e/fixtures/test"
import { totpCode } from "~/e2e/fixtures/totp"
import { ROUTES } from "~/src/routes"

const TWO_FACTOR_VERIFY_TOTP = "/two-factor/verify-totp"

export const turnOnTestTwoFactor = async ({
  email,
  request,
}: {
  readonly email: User["select"]["email"]
  readonly request: APIRequestContext
}): Promise<void> => {
  const response = await request.get("/__test/two-factor/turn-on", { params: { email } })
  expect(response.ok()).toBe(true)
  e2eZodSchemas.turnedOn.parse(await response.json())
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
