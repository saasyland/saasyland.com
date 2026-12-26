import type { models } from "@polar-sh/sdk/2026-10"

import { POLAR_SERVER, POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"

export const ANY_SUBDOMAIN = "*."
export const CHECKOUT_THEME = { DARK: "dark", LIGHT: "light" } as const
export const POLAR_BASIS_POINTS_PER_PERCENT = 100
export const POLAR_BASIS_POINTS_PER_WHOLE = 10_000

export const POLAR_BENEFIT_TYPE = {
  CUSTOM: "custom",
  LICENSE_KEYS: "license_keys",
} as const satisfies Record<string, models.BenefitType>

export const POLAR_CHECKOUT_DEFAULT_LANGUAGE = "en"
export const POLAR_CHECKOUT_ID_PLACEHOLDER = "{CHECKOUT_ID}"

export const POLAR_CHECKOUT_LANGUAGES: Readonly<Partial<Record<SupportedLocale, string>>> = {
  "de-DE": "de",
  "en-US": POLAR_CHECKOUT_DEFAULT_LANGUAGE,
  "es-ES": "es",
  "fr-FR": "fr",
  "it-IT": "it",
  "ja-JP": "ja",
  "pl-PL": "pl",
  "pt-BR": "pt",
}

export const POLAR_CUSTOMER_SESSION_TOKEN_PARAM = "customer_session_token" satisfies keyof models.CheckoutPublicConfirmed

export const POLAR_CUSTOM_FIELD_TYPE = {
  CHECKBOX: "checkbox",
} as const satisfies Record<string, models.CustomFieldType>

export const POLAR_DEFAULT_PAUSE_SECONDS = 60
export const POLAR_DISCOUNTS_QUERY_KEY = ["polar", "getPolarDiscounts"]
export const POLAR_DISCOUNT_CODE_MAX_LENGTH = 256
export const POLAR_DISCOUNT_CODE_MIN_LENGTH = 3

export const POLAR_DISCOUNT_DURATION = {
  FOREVER: "forever",
  ONCE: "once",
  REPEATING: "repeating",
} as const satisfies Record<string, models.DiscountDuration>

export const POLAR_DISCOUNT_METADATA = {
  REGIONAL_COUNTRIES: "regional_pricing_countries",
} as const

export const POLAR_DISCOUNT_MUTATION_KEYS = {
  CREATE: ["polar", "createPolarDiscount"],
  DELETE: ["polar", "deletePolarDiscount"],
} as const

export const POLAR_DISCOUNT_PERCENT_RANGE = { MAX: 100, MIN: 1 } as const

export const POLAR_DISCOUNT_SORTING = {
  NAME: "name",
} as const satisfies Record<string, models.DiscountSortProperty>

export const POLAR_DISCOUNT_STATUS = {
  ACTIVE: "active",
  EXPIRED: "expired",
  SCHEDULED: "scheduled",
  USED_UP: "usedUp",
} as const

export const POLAR_DISCOUNT_STATUSES = [
  POLAR_DISCOUNT_STATUS.ACTIVE,
  POLAR_DISCOUNT_STATUS.SCHEDULED,
  POLAR_DISCOUNT_STATUS.USED_UP,
  POLAR_DISCOUNT_STATUS.EXPIRED,
] as const

export type PolarDiscountStatus = (typeof POLAR_DISCOUNT_STATUSES)[number]

export const POLAR_DISCOUNT_TYPE = {
  FIXED: "fixed",
  PERCENTAGE: "percentage",
} as const satisfies Record<string, models.DiscountType>

export const AMOUNT_INPUT_FORMATS = {
  [POLAR_DISCOUNT_TYPE.FIXED]: { currency: DEFAULT_CURRENCY_CODE, style: "currency" },
  [POLAR_DISCOUNT_TYPE.PERCENTAGE]: { maximumFractionDigits: 0 },
} as const

export const POLAR_DISCOUNT_VALIDATION = {
  AMOUNT_TOO_LOW: "amountTooLow",
  CODE_FORMAT: "codeFormat",
  CODE_TAKEN: "codeTaken",
  COUNT_INVALID: "countInvalid",
  NAME_REQUIRED: "nameRequired",
  PERCENT_RANGE: "percentRange",
} as const

export const POLAR_DISPUTE_NEWEST_FIRST = "-created_at" satisfies models.DisputeSortProperty

export const POLAR_DISPUTE_STATUS = {
  EARLY_WARNING: "early_warning",
  LOST: "lost",
  NEEDS_RESPONSE: "needs_response",
  PREVENTED: "prevented",
  UNDER_REVIEW: "under_review",
  WON: "won",
} as const satisfies Record<string, models.DisputeStatus>

export const POLAR_DISPUTE_STATUSES = [
  POLAR_DISPUTE_STATUS.EARLY_WARNING,
  POLAR_DISPUTE_STATUS.NEEDS_RESPONSE,
  POLAR_DISPUTE_STATUS.UNDER_REVIEW,
  POLAR_DISPUTE_STATUS.PREVENTED,
  POLAR_DISPUTE_STATUS.WON,
  POLAR_DISPUTE_STATUS.LOST,
] as const

export const POLAR_FIXED_PRICE = "fixed" satisfies models.ProductPriceFixedCreate["amount_type"]
export const POLAR_ID_MAX_LENGTH = 64

export const POLAR_LICENSE_KEY_STATUS = {
  DISABLED: "disabled",
  GRANTED: "granted",
  REVOKED: "revoked",
} as const satisfies Record<string, models.LicenseKeyStatus>

export const POLAR_MINIMUM_PRICE_AMOUNT = 50

export const POLAR_ORDER_STATUS = {
  DRAFT: "draft",
  PAID: "paid",
  PARTIALLY_REFUNDED: "partially_refunded",
  PENDING: "pending",
  REFUNDED: "refunded",
  VOID: "void",
} as const satisfies Record<string, models.OrderStatus>

export const POLAR_ORGANIZATION_SLUG = "saasyland"
export const POLAR_PAGE_SIZE = 100
export const POLAR_PRICE_CURRENCY = "usd" satisfies models.PresentmentCurrency
export const POLAR_PRICE_SNAPSHOT_CACHE_SECONDS = 300
export const POLAR_PRICE_SNAPSHOT_KEY = "polar:prices"

export const POLAR_PRICE_TYPE = {
  CUSTOM: "custom",
  FIXED: "fixed",
  METERED_TIERS: "metered_tiers",
  METERED_UNIT: "metered_unit",
  SEAT_BASED: "seat_based",
  UNIT_BASED: "unit_based",
} as const satisfies Record<string, models.ProductPrice["amount_type"]>

export const POLAR_PRODUCTS_PATH = "products"
export const POLAR_PRODUCTS_QUERY_KEY = ["polar", "getPolarProducts"]

export const POLAR_PRODUCT_MUTATION_KEYS = {
  ARCHIVE: ["polar", "archivePolarProduct"],
  CREATE: ["polar", "createPolarProduct"],
  UPDATE: ["polar", "updatePolarProduct"],
} as const

export const POLAR_PRODUCT_NAME_MIN_LENGTH = 3

export const POLAR_PRODUCT_SORTING = {
  NAME: "name",
} as const satisfies Record<string, models.ProductSortProperty>

export const POLAR_PRODUCT_VALIDATION = {
  DESCRIPTION_REQUIRED: "descriptionRequired",
  NAME_TOO_SHORT: "nameTooShort",
  PRICE_TOO_LOW: "priceTooLow",
} as const

export const POLAR_PRODUCT_VISIBILITY = {
  DRAFT: "draft",
  PRIVATE: "private",
  PUBLIC: "public",
} as const satisfies Record<string, models.ProductVisibility>

export const POLAR_PRODUCT_STATUS = {
  ARCHIVED: "archived",
  ...POLAR_PRODUCT_VISIBILITY,
} as const

export const POLAR_PRODUCT_STATUSES = [
  POLAR_PRODUCT_STATUS.PUBLIC,
  POLAR_PRODUCT_STATUS.PRIVATE,
  POLAR_PRODUCT_STATUS.DRAFT,
  POLAR_PRODUCT_STATUS.ARCHIVED,
] as const

export type PolarProductStatus = (typeof POLAR_PRODUCT_STATUSES)[number]

export const POLAR_RECURRING_INTERVAL = {
  DAY: "day",
  MONTH: "month",
  WEEK: "week",
  YEAR: "year",
} as const satisfies Record<string, models.RecurringInterval>

export const POLAR_REFUND_REASON = {
  CUSTOMER_REQUEST: "customer_request",
  DUPLICATE: "duplicate",
  FRAUDULENT: "fraudulent",
  OTHER: "other",
  SATISFACTION_GUARANTEE: "satisfaction_guarantee",
  SERVICE_DISRUPTION: "service_disruption",
} as const satisfies Record<string, models.RefundCreate["reason"]>

export const POLAR_REFUND_REASONS = [
  POLAR_REFUND_REASON.CUSTOMER_REQUEST,
  POLAR_REFUND_REASON.SATISFACTION_GUARANTEE,
  POLAR_REFUND_REASON.DUPLICATE,
  POLAR_REFUND_REASON.SERVICE_DISRUPTION,
  POLAR_REFUND_REASON.FRAUDULENT,
  POLAR_REFUND_REASON.OTHER,
] as const

export const POLAR_REFUND_STATUS = {
  SUCCEEDED: "succeeded",
} as const satisfies Record<string, models.RefundStatus>

export const POLAR_REQUEST_TIMEOUT_SECONDS = 3

export const POLAR_SCOPE = {
  BENEFITS: "benefits:read",
  CHECKOUTS: "checkouts:write",
  CUSTOMERS_WRITE: "customers:write",
  CUSTOMER_SESSIONS: "customer_sessions:write",
  DISCOUNTS: "discounts:read",
  DISCOUNTS_WRITE: "discounts:write",
  DISPUTES: "disputes:read",
  LICENSE_KEYS: "license_keys:write",
  ORDERS: "orders:read",
  ORGANIZATIONS: "organizations:read",
  PRODUCTS: "products:read",
  PRODUCTS_WRITE: "products:write",
  REFUNDS_WRITE: "refunds:write",
  WEBHOOKS: "webhooks:read",
} as const

export type PolarScope = (typeof POLAR_SCOPE)[keyof typeof POLAR_SCOPE]

export const POLAR_SERVER_BY_ENVIRONMENT = {
  [ENVIRONMENT.DEVELOPMENT]: POLAR_SERVER.SANDBOX,
  [ENVIRONMENT.PREVIEW]: POLAR_SERVER.SANDBOX,
  [ENVIRONMENT.PRODUCTION]: POLAR_SERVER.PRODUCTION,
} as const

export const POLAR_SITE_SCOPE_USES: Readonly<Partial<Record<PolarScope, string>>> = {
  [POLAR_SCOPE.DISCOUNTS]:
    ", which the deployed site needs too: the site reads the regional prices from the regional discounts with it (readPolarPrices)",
  [POLAR_SCOPE.PRODUCTS]:
    ", which the deployed site needs too: the site reads every price it shows with it (readPolarPrices), and the admin product catalogue and the dashboard's product count list the products with it (getPolarProducts)",
}

export const POLAR_SUBSCRIPTION_STATUS = {
  ACTIVE: "active",
  CANCELED: "canceled",
  INCOMPLETE: "incomplete",
  INCOMPLETE_EXPIRED: "incomplete_expired",
  PAST_DUE: "past_due",
  PAUSED: "paused",
  TRIALING: "trialing",
  TRIAL_ENDED: "trial_ended",
  UNPAID: "unpaid",
} as const satisfies Record<string, models.SubscriptionStatus>

export const POLAR_TAX_BEHAVIOR = {
  EXCLUSIVE: "exclusive",
  INCLUSIVE: "inclusive",
  LOCATION: "location",
} as const satisfies Record<string, models.TaxBehaviorOption>

export const POLAR_WEBHOOK_FORMAT = {
  RAW: "raw",
  SLACK: "slack",
} as const satisfies Record<string, models.WebhookFormat>

export const PRICE_WEBHOOK_EVENTS = [
  POLAR_WEBHOOK_EVENT.DISCOUNT_CREATED,
  POLAR_WEBHOOK_EVENT.DISCOUNT_DELETED,
  POLAR_WEBHOOK_EVENT.DISCOUNT_UPDATED,
  POLAR_WEBHOOK_EVENT.PRODUCT_CREATED,
  POLAR_WEBHOOK_EVENT.PRODUCT_UPDATED,
] as const

export const REGIONAL_COUNTRIES_SEPARATOR = ","
