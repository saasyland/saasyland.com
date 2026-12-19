import { POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"

import { SECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"

export const ORDER_STATUSES = [
  POLAR_ORDER_STATUS.DRAFT,
  POLAR_ORDER_STATUS.PENDING,
  POLAR_ORDER_STATUS.PAID,
  POLAR_ORDER_STATUS.REFUNDED,
  POLAR_ORDER_STATUS.PARTIALLY_REFUNDED,
  POLAR_ORDER_STATUS.VOID,
] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const ORDER_INVOICE_STATUS = {
  GENERATING: "generating",
  ISSUED: "issued",
  MISSING_DETAILS: "missingDetails",
  PENDING: "pending",
} as const

export const RECENT_ORDERS_LIMIT = 3

export const ORDER_INVOICE_POLL_MS = 2000

export const ORDER_INVOICE_POLL_ATTEMPTS = 10

export const INVOICE_RATE_LIMIT_KIND = "order-invoice"

export const INVOICE_RATE_LIMIT = { max: 10, window: SECONDS_PER_MINUTE } as const

export const REVENUE_ORDER_STATUSES = [
  POLAR_ORDER_STATUS.PAID,
  POLAR_ORDER_STATUS.PARTIALLY_REFUNDED,
  POLAR_ORDER_STATUS.REFUNDED,
] as const satisfies readonly OrderStatus[]

export const ORDER_WEBHOOK_EVENTS = [
  POLAR_WEBHOOK_EVENT.ORDER_CREATED,
  POLAR_WEBHOOK_EVENT.ORDER_PAID,
  POLAR_WEBHOOK_EVENT.ORDER_REFUNDED,
  POLAR_WEBHOOK_EVENT.ORDER_UPDATED,
] as const

export const ORDER_SORT_COLUMNS = ["placedAt", "totalAmount", "refundedAmount", "status"] as const

export const CUSTOMER_SORT_COLUMNS = ["customer", "orders", "lastOrderAt", "signedUpAt"] as const

export const ORDER_DISCOUNT_FILTER = {
  ANY: "any",
  NONE: "none",
} as const

export const ORDER_DISCOUNT_FILTERS = [ORDER_DISCOUNT_FILTER.ANY, ORDER_DISCOUNT_FILTER.NONE] as const

export const ORDER_MIRROR_DETAILS = [
  "placedAt",
  "changedAt",
  "product",
  "total",
  "refunded",
  "discount",
  "discountAmount",
  "billingCountry",
  "invoiceNumber",
  "subscription",
  "customerId",
] as const

export const ORDER_POLAR_AMOUNTS = ["subtotal", "discount", "net", "tax", "total", "refunded", "refundedTax"] as const

export const ORDER_POLAR_DETAILS = ["status", "discountName", "billingName", "billingCountry", "customerName", "customerEmail"] as const

export const ORDER_DISPUTE_DETAILS = ["amount", "openedAt", "reason", "evidenceDueBy"] as const

export const REVENUE_SUMMARY = ["net", "orders", "refunded"] as const

export const POLAR_READ = {
  AVAILABLE: "available",
  UNAVAILABLE: "unavailable",
} as const

export const ORDER_CHECKOUT_METADATA = {
  LOCALE: "locale",
} as const

export const CHECKOUT_RATE_LIMIT_KIND = "start-checkout"

export const CHECKOUT_RATE_LIMIT = { max: 10, window: SECONDS_PER_MINUTE } as const

export const ORDER_QUERY_KEYS = {
  ALL: ["order"],
  BUYER_RETENTION: ["order", "getBuyerRetention"],
  CHURN: ["order", "getChurn"],
  CURRENT: ["order", "current"],
  CURRENT_INVOICE: ["order", "currentInvoice"],
  CURRENT_RECENT: ["order", "current", "recent"],
  CUSTOMERS: ["order", "getCustomers"],
  DETAIL: ["order", "getOrder"],
  FILTERS: ["order", "getOrderFilters"],
  LIST: ["order", "getOrders"],
  POLAR_DETAIL: ["order", "getOrderPolar"],
  PRODUCT_SALES: ["order", "getProductSales"],
  REVENUE: ["order", "getRevenue"],
  SALES_FUNNEL: ["order", "getSalesFunnel"],
  SEARCH: ["order", "searchOrders"],
  USER: ["order", "getUserOrders"],
} as const

export const ORDER_MUTATION_KEYS = {
  REFUND: ["order", "refundOrder"],
  REQUEST_INVOICE: ["order", "requestCurrentOrderInvoice"],
} as const

export const ORDER_REFUND_COMMENT_MAX_LENGTH = 500

export const ORDER_REFUND_LOCK = { KIND: "refund-order", SECONDS: SECONDS_PER_MINUTE } as const

export const ORDER_REFUND_METADATA = { IDEMPOTENCY_KEY: "idempotency_key" } as const

export const ORDER_REFUNDS_PER_PAGE = 100

export const ORDER_REFUND_VALIDATION = {
  AMOUNT_RANGE: "amountRange",
  COMMENT_TOO_LONG: "commentTooLong",
} as const

export const CHECKOUT_OVERLAY_GRACE_MS = 10_000
