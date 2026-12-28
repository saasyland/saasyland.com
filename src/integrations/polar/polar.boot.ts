import type { Environment, models } from "@polar-sh/sdk/2026-10"

export const POLAR_SERVER = {
  PRODUCTION: "production",
  SANDBOX: "sandbox",
} as const satisfies Record<string, Environment>

const POLAR_SERVERS: readonly string[] = Object.values(POLAR_SERVER)

const isPolarServer = (value: string): value is Environment => POLAR_SERVERS.includes(value)

export const polarServerOf = (value: string): Environment => {
  if (isPolarServer(value)) {
    return value
  }

  throw new Error(`POLAR_SERVER names no Polar server: set it to ${POLAR_SERVERS.join(" or ")}.`)
}

export const POLAR_DASHBOARD_HOSTS = {
  [POLAR_SERVER.PRODUCTION]: "polar.sh",
  [POLAR_SERVER.SANDBOX]: "sandbox.polar.sh",
} as const satisfies Record<Environment, string>

export const POLAR_WEBHOOK_EVENT = {
  BENEFIT_GRANT_CREATED: "benefit_grant.created",
  BENEFIT_GRANT_REVOKED: "benefit_grant.revoked",
  DISCOUNT_CREATED: "discount.created",
  DISCOUNT_DELETED: "discount.deleted",
  DISCOUNT_UPDATED: "discount.updated",
  DISPUTE_CREATED: "dispute.created",
  DISPUTE_UPDATED: "dispute.updated",
  ORDER_CREATED: "order.created",
  ORDER_PAID: "order.paid",
  ORDER_REFUNDED: "order.refunded",
  ORDER_UPDATED: "order.updated",
  PRODUCT_CREATED: "product.created",
  PRODUCT_UPDATED: "product.updated",
  SUBSCRIPTION_CREATED: "subscription.created",
  SUBSCRIPTION_UPDATED: "subscription.updated",
} as const satisfies Record<string, models.WebhookEventType>

export const polarCheckoutOrigin = (server: string): string => `https://${POLAR_DASHBOARD_HOSTS[polarServerOf(server)]}`
