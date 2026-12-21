import type { APIRequestContext, APIResponse } from "@playwright/test"
import * as zod from "zod"

import { expect } from "~/e2e/fixtures/test"
import { ROUTES } from "~/src/routes"

export const signedWebhookSchema = zod.object({ body: zod.string(), headers: zod.record(zod.string(), zod.string()) })

export type SignedWebhook = zod.infer<typeof signedWebhookSchema>

interface Delivery {
  readonly request: APIRequestContext
  readonly signedWebhook: SignedWebhook
}

export const deliverWebhook = ({ request, signedWebhook: { body, headers } }: Delivery): Promise<APIResponse> =>
  request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`, { data: body, headers })

export const deliverAcceptedWebhook = async (delivery: Delivery): Promise<void> => {
  await expect(await deliverWebhook(delivery)).toBeOK()
}
