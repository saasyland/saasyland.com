import type { Environment, models } from "@polar-sh/sdk/2026-10"

export const POLAR_SERVER = {
  PRODUCTION: "production",
  SANDBOX: "sandbox",
} as const satisfies Record<string, Environment>

export const POLAR_DASHBOARD_HOSTS = {
  [POLAR_SERVER.PRODUCTION]: "polar.sh",
  [POLAR_SERVER.SANDBOX]: "sandbox.polar.sh",
} as const satisfies Record<Environment, string>

export const POLAR_WEBHOOK_EVENT = {
  DISCOUNT_CREATED: "discount.created",
  DISCOUNT_DELETED: "discount.deleted",
  DISCOUNT_UPDATED: "discount.updated",
  ORDER_CREATED: "order.created",
  ORDER_PAID: "order.paid",
  ORDER_REFUNDED: "order.refunded",
  ORDER_UPDATED: "order.updated",
  PRODUCT_CREATED: "product.created",
  PRODUCT_UPDATED: "product.updated",
  SUBSCRIPTION_CREATED: "subscription.created",
  SUBSCRIPTION_UPDATED: "subscription.updated",
} as const satisfies Record<string, models.WebhookEventType>

export const polarCheckoutOrigin = (server: Environment): string => `https://${POLAR_DASHBOARD_HOSTS[server]}`
