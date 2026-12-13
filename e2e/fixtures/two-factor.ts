import type { APIRequestContext } from "@playwright/test"
import * as zod from "zod"

import { ROUTES } from "~/src/routes"
import { TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { expect } from "~/e2e/fixtures/test"
import { totpCode } from "~/e2e/fixtures/totp"

const TWO_FACTOR_VERIFY_TOTP = "/two-factor/verify-totp"

const turnedOnSchema = zod.object({ enabled: zod.literal(1) })

export const turnOnTestTwoFactor = async (request: APIRequestContext, email: string): Promise<void> => {
  const response = await request.get("/__test/two-factor/turn-on", { params: { email } })
  expect(response.ok()).toBe(true)
  turnedOnSchema.parse(await response.json())
}

export const completeTwoFactorThroughTheApi = async (request: APIRequestContext, origin: string): Promise<void> => {
  const verified = await request.post(`${ROUTES.API.AUTH.BASE}${TWO_FACTOR_VERIFY_TOTP}`, {
    data: { code: totpCode(TEST_TWO_FACTOR_SECRET) },
    headers: { "CF-Connecting-IP": `2001:db8:${crypto.randomUUID().slice(0, 4)}::`, Origin: origin },
  })
  expect(verified.ok()).toBe(true)
}
