import type { models, webhooks } from "@polar-sh/sdk/2026-10"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { refreshPriceSnapshot } from "~/src/integrations/polar/polar.prices"
import type { Polar } from "~/src/integrations/polar/polar.types"

import { LICENSE } from "~/src/modules/license/license.constants"
import { licenseWebhookHandlers } from "~/src/modules/license/license.webhooks"
import { ORDER } from "~/src/modules/order/order.constants"
import { recordOrder } from "~/src/modules/order/use-cases/record-order"
import { SUBSCRIPTION } from "~/src/modules/subscription/subscription.constants"
import { recordSubscription } from "~/src/modules/subscription/use-cases/record-subscription"

import { attemptAsync } from "~/src/lib/errors/result"

const isOneOf = <Events extends readonly models.WebhookEventType[]>(
  events: Events,
  event: webhooks.WebhookPayload,
): event is Extract<webhooks.WebhookPayload, { type: Events[number] }> => events.includes(event.type)

export const POLAR_EVENT_HANDLERS = [
  {
    events: ORDER.WEBHOOK_EVENTS,

    handle: async (event) => {
      if (isOneOf(ORDER.WEBHOOK_EVENTS, event)) {
        await recordOrder(event.data)
      }
    },
  },
  {
    events: SUBSCRIPTION.WEBHOOK_EVENTS,

    handle: async (event) => {
      if (isOneOf(SUBSCRIPTION.WEBHOOK_EVENTS, event)) {
        await recordSubscription(event.data)
      }
    },
  },
  {
    events: Object.values(LICENSE.WEBHOOK_EVENTS),

    handle: async (event) => {
      if (event.type === LICENSE.WEBHOOK_EVENTS.onBenefitGrantCreated) {
        await licenseWebhookHandlers.onBenefitGrantCreated(event)
      }

      if (event.type === LICENSE.WEBHOOK_EVENTS.onBenefitGrantRevoked) {
        await licenseWebhookHandlers.onBenefitGrantRevoked(event)
      }

      if (event.type === LICENSE.WEBHOOK_EVENTS.onDisputeCreated) {
        await licenseWebhookHandlers.onDisputeCreated(event)
      }

      if (event.type === LICENSE.WEBHOOK_EVENTS.onDisputeUpdated) {
        await licenseWebhookHandlers.onDisputeUpdated(event)
      }

      if (event.type === LICENSE.WEBHOOK_EVENTS.onOrderPaid) {
        await licenseWebhookHandlers.onOrderPaid(event)
      }

      if (event.type === LICENSE.WEBHOOK_EVENTS.onOrderRefunded) {
        await licenseWebhookHandlers.onOrderRefunded(event)
      }
    },
  },
  {
    events: POLAR.PRICE.WEBHOOK_EVENTS,

    handle: async () => {
      await refreshPriceSnapshot()
    },
  },
] as const satisfies readonly Polar["eventHandler"][]

export const handlePolarEvent = async (event: webhooks.WebhookPayload): Promise<void> => {
  const handlers = POLAR_EVENT_HANDLERS.filter(({ events }: Polar["eventHandler"]) => events.includes(event.type))
  const results = await Promise.all(handlers.map(({ handle }) => attemptAsync(() => handle(event))))

  if (results.every(({ ok }) => ok)) {
    return
  }

  const errors = results.flatMap((result) => (result.ok ? [] : result.error))

  throw new AggregateError(errors, `${errors.length} of ${results.length} handlers failed on ${event.type}`)
}
