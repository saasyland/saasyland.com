import type { APIRequestContext, APIResponse } from "@playwright/test"
import * as zod from "zod"

import { ROUTES } from "~/src/routes"
import { expect } from "~/e2e/fixtures/test"

export const signedWebhookSchema = zod.object({ body: zod.string(), headers: zod.record(zod.string(), zod.string()) })

export type SignedWebhook = zod.infer<typeof signedWebhookSchema>

interface Delivery {
  readonly request: APIRequestContext
  readonly signedWebhook: SignedWebhook
}

export const deliverWebhook = async ({ request, signedWebhook: { body, headers } }: Delivery): Promise<APIResponse> =>
  request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`, { data: body, headers })

export const deliverAcceptedWebhook = async (delivery: Delivery): Promise<void> => {
  expect((await deliverWebhook(delivery)).ok()).toBe(true)
}
