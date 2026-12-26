import type { models, webhooks } from "@polar-sh/sdk/2026-10"

import { PRICE_WEBHOOK_EVENTS } from "~/src/integrations/polar/polar.constants"
import { refreshPriceSnapshot } from "~/src/integrations/polar/polar.prices"

import { LICENSE_WEBHOOK_EVENTS } from "~/src/modules/license/license.constants"
import { licenseWebhookHandlers } from "~/src/modules/license/license.webhooks"
import { ORDER_WEBHOOK_EVENTS } from "~/src/modules/order/order.constants"
import { recordOrder } from "~/src/modules/order/use-cases/record-order"
import { SUBSCRIPTION_WEBHOOK_EVENTS } from "~/src/modules/subscription/subscription.constants"
import { recordSubscription } from "~/src/modules/subscription/use-cases/record-subscription"

export interface PolarEventHandler {
  readonly events: readonly models.WebhookEventType[]
  readonly handle: (event: webhooks.WebhookPayload) => Promise<void>
}

type EventOf<Events extends readonly models.WebhookEventType[]> = Extract<webhooks.WebhookPayload, { type: Events[number] }>

const isOneOf = <Events extends readonly models.WebhookEventType[]>(
  events: Events,
  event: webhooks.WebhookPayload,
): event is EventOf<Events> => events.includes(event.type)

export const POLAR_EVENT_HANDLERS = [
  {
    events: ORDER_WEBHOOK_EVENTS,

    handle: async (event) => {
      if (isOneOf(ORDER_WEBHOOK_EVENTS, event)) {
        await recordOrder(event.data)
      }
    },
  },
  {
    events: SUBSCRIPTION_WEBHOOK_EVENTS,

    handle: async (event) => {
      if (isOneOf(SUBSCRIPTION_WEBHOOK_EVENTS, event)) {
        await recordSubscription(event.data)
      }
    },
  },
  {
    events: Object.values(LICENSE_WEBHOOK_EVENTS),

    handle: async (event) => {
      if (event.type === LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated) {
        await licenseWebhookHandlers.onBenefitGrantCreated(event)
      }

      if (event.type === LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked) {
        await licenseWebhookHandlers.onBenefitGrantRevoked(event)
      }

      if (event.type === LICENSE_WEBHOOK_EVENTS.onDisputeCreated) {
        await licenseWebhookHandlers.onDisputeCreated(event)
      }

      if (event.type === LICENSE_WEBHOOK_EVENTS.onDisputeUpdated) {
        await licenseWebhookHandlers.onDisputeUpdated(event)
      }

      if (event.type === LICENSE_WEBHOOK_EVENTS.onOrderPaid) {
        await licenseWebhookHandlers.onOrderPaid(event)
      }

      if (event.type === LICENSE_WEBHOOK_EVENTS.onOrderRefunded) {
        await licenseWebhookHandlers.onOrderRefunded(event)
      }
    },
  },
  {
    events: PRICE_WEBHOOK_EVENTS,

    handle: async () => {
      await refreshPriceSnapshot()
    },
  },
] as const satisfies readonly PolarEventHandler[]

export const handlePolarEvent = async (event: webhooks.WebhookPayload): Promise<void> => {
  const results = await Promise.allSettled(
    POLAR_EVENT_HANDLERS.filter(({ events }: PolarEventHandler) => events.includes(event.type)).map(({ handle }) => handle(event)),
  )
  const failures = results.filter((result) => result.status === "rejected")
  const [failure] = failures

  if (failure) {
    throw new AggregateError(
      failures.map(({ reason }): unknown => reason),
      `${failures.length} of ${results.length} handlers failed on ${event.type}`,
    )
  }
}
