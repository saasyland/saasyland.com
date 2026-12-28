import type { APIRequestContext, APIResponse } from "@playwright/test"

import type { E2e } from "~/e2e/e2e.types"
import { expect } from "~/e2e/fixtures/test"
import { ROUTES } from "~/src/routes"

interface Delivery {
  readonly request: APIRequestContext
  readonly signedWebhook: E2e["signedWebhook"]
}

export const deliverWebhook = ({ request, signedWebhook: { body, headers } }: Delivery): Promise<APIResponse> =>
  request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`, { data: body, headers })

export const deliverAcceptedWebhook = async (delivery: Delivery): Promise<void> => {
  await expect(await deliverWebhook(delivery)).toBeOK()
}
