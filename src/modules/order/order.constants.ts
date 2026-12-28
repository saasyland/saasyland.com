import { POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { TIME } from "~/src/modules/_core/constants/time"

const DISCOUNT_FILTER = {
  ANY: "any",
  NONE: "none",
} as const

export const ORDER = {
  CHECKOUT: {
    METADATA: {
      LOCALE: "locale",
    },
    OVERLAY_GRACE_MS: 10_000,
    RATE_LIMIT: { max: 10, window: TIME.SECONDS_PER_MINUTE },
  },
  CUSTOMER_SORT_COLUMNS: ["customer", "orders", "lastOrderAt", "signedUpAt"],
  DETAIL_SEPARATOR: " · ",
  DISCOUNT_FILTER,
  DISCOUNT_FILTERS: [DISCOUNT_FILTER.ANY, DISCOUNT_FILTER.NONE],
  DISPUTE_DETAILS: ["amount", "openedAt", "reason", "evidenceDueBy"],
  INVOICE: {
    POLL_ATTEMPTS: 10,
    POLL_MS: 2000,
    RATE_LIMIT: { max: 10, window: TIME.SECONDS_PER_MINUTE },
    STATUS: {
      GENERATING: "generating",
      ISSUED: "issued",
      MISSING_DETAILS: "missingDetails",
      PENDING: "pending",
    },
  },
  MIRROR_DETAILS: [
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
  ],
  MUTATION_KEYS: {
    REFUND: ["order", "refundOrder"],
    REQUEST_INVOICE: ["order", "requestCurrentOrderInvoice"],
  },
  POLAR_AMOUNTS: ["subtotal", "discount", "net", "tax", "total", "refunded", "refundedTax"],
  POLAR_DETAILS: ["status", "discountName", "billingName", "billingCountry", "customerName", "customerEmail"],
  QUERY_KEYS: {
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
  },
  RECENT_LIMIT: 3,
  REFUND: {
    COMMENT_MAX_LENGTH: 500,
    LOCK: { ATTEMPTS: 1, KIND: "refund-order", POLL_MS: 0, SECONDS: TIME.SECONDS_PER_MINUTE },
    METADATA: { IDEMPOTENCY_KEY: "idempotency_key" },
    PER_PAGE: 100,
    VALIDATION: {
      AMOUNT_RANGE: "amountRange",
      COMMENT_TOO_LONG: "commentTooLong",
    },
  },
  REVENUE_STATUSES: [POLAR.ORDER_STATUS.PAID, POLAR.ORDER_STATUS.PARTIALLY_REFUNDED, POLAR.ORDER_STATUS.REFUNDED],
  REVENUE_SUMMARY: ["net", "orders", "refunded"],
  SORT_COLUMNS: ["placedAt", "totalAmount", "refundedAmount", "status"],
  STATUSES: [
    POLAR.ORDER_STATUS.DRAFT,
    POLAR.ORDER_STATUS.PENDING,
    POLAR.ORDER_STATUS.PAID,
    POLAR.ORDER_STATUS.REFUNDED,
    POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
    POLAR.ORDER_STATUS.VOID,
  ],
  WEBHOOK_EVENTS: [
    POLAR_WEBHOOK_EVENT.ORDER_CREATED,
    POLAR_WEBHOOK_EVENT.ORDER_PAID,
    POLAR_WEBHOOK_EVENT.ORDER_REFUNDED,
    POLAR_WEBHOOK_EVENT.ORDER_UPDATED,
  ],
} as const
