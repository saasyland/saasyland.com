import { POLAR_SERVER, POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"

const DISCOUNT_STATUS = {
  ACTIVE: "active",
  EXPIRED: "expired",
  SCHEDULED: "scheduled",
  USED_UP: "usedUp",
} as const

const DISCOUNT_TYPE = {
  FIXED: "fixed",
  PERCENTAGE: "percentage",
} as const

const DISPUTE_STATUS = {
  EARLY_WARNING: "early_warning",
  LOST: "lost",
  NEEDS_RESPONSE: "needs_response",
  PREVENTED: "prevented",
  UNDER_REVIEW: "under_review",
  WON: "won",
} as const

const PRODUCT_STATUS = {
  ARCHIVED: "archived",
  DRAFT: "draft",
  PRIVATE: "private",
  PUBLIC: "public",
} as const

const REFUND_REASON = {
  CUSTOMER_REQUEST: "customer_request",
  DUPLICATE: "duplicate",
  FRAUDULENT: "fraudulent",
  OTHER: "other",
  SATISFACTION_GUARANTEE: "satisfaction_guarantee",
  SERVICE_DISRUPTION: "service_disruption",
} as const

const SCOPE = {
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

export const POLAR = {
  AMOUNT_INPUT_FORMATS: {
    [DISCOUNT_TYPE.FIXED]: { ...I18N.FORMATS.number.currency, currency: DEFAULT_CURRENCY.CODE },
    [DISCOUNT_TYPE.PERCENTAGE]: { maximumFractionDigits: 0 },
  },
  ANY_SUBDOMAIN: "*.",
  BASIS_POINTS: {
    PER_PERCENT: 100,
    PER_WHOLE: 10_000,
  },
  BENEFIT_TYPE: {
    CUSTOM: "custom",
    LICENSE_KEYS: "license_keys",
  },
  CHECKOUT: {
    ID_PLACEHOLDER: "{CHECKOUT_ID}",
    LANGUAGES: {
      [I18N.SUPPORTED_LOCALE.DE_DE]: "de",
      [I18N.SUPPORTED_LOCALE.EN_US]: "en",
      [I18N.SUPPORTED_LOCALE.ES_ES]: "es",
      [I18N.SUPPORTED_LOCALE.FR_FR]: "fr",
      [I18N.SUPPORTED_LOCALE.IT_IT]: "it",
      [I18N.SUPPORTED_LOCALE.JA_JP]: "ja",
      [I18N.SUPPORTED_LOCALE.PL_PL]: "pl",
      [I18N.SUPPORTED_LOCALE.PT_BR]: "pt",
      [I18N.SUPPORTED_LOCALE.UK_UA]: "en",
    },
  },
  CUSTOMER_SESSION_TOKEN_PARAM: "customer_session_token",
  CUSTOM_FIELD_TYPE: {
    CHECKBOX: "checkbox",
  },
  DEFAULT_PAUSE_SECONDS: 60,
  DISCOUNT: {
    CODE_MAX_LENGTH: 256,
    CODE_MIN_LENGTH: 3,
    DURATION: {
      FOREVER: "forever",
      ONCE: "once",
      REPEATING: "repeating",
    },
    METADATA: {
      REGIONAL_COUNTRIES: "regional_pricing_countries",
    },
    MINIMUM_AMOUNT: fromMinorUnits({ currency: DEFAULT_CURRENCY.CODE, minorUnits: 1 }),
    MUTATION_KEYS: {
      CREATE: ["polar", "createPolarDiscount"],
      DELETE: ["polar", "deletePolarDiscount"],
    },
    PERCENT_RANGE: { MAX: 100, MIN: 1 },
    QUERY_KEY: ["polar", "getPolarDiscounts"],
    SORTING: {
      NAME: "name",
    },
    STATUS: DISCOUNT_STATUS,
    STATUSES: [DISCOUNT_STATUS.ACTIVE, DISCOUNT_STATUS.SCHEDULED, DISCOUNT_STATUS.USED_UP, DISCOUNT_STATUS.EXPIRED],
    TYPE: DISCOUNT_TYPE,
    VALIDATION: {
      AMOUNT_TOO_LOW: "amountTooLow",
      CODE_FORMAT: "codeFormat",
      CODE_TAKEN: "codeTaken",
      COUNT_INVALID: "countInvalid",
      NAME_REQUIRED: "nameRequired",
      PERCENT_RANGE: "percentRange",
    },
  },
  DISPUTE: {
    NEWEST_FIRST: "-created_at",
    STATUS: DISPUTE_STATUS,
    STATUSES: [
      DISPUTE_STATUS.EARLY_WARNING,
      DISPUTE_STATUS.NEEDS_RESPONSE,
      DISPUTE_STATUS.UNDER_REVIEW,
      DISPUTE_STATUS.PREVENTED,
      DISPUTE_STATUS.WON,
      DISPUTE_STATUS.LOST,
    ],
  },
  FIXED_PRICE: "fixed",
  ID_MAX_LENGTH: 64,
  LICENSE_KEY_STATUS: {
    DISABLED: "disabled",
    GRANTED: "granted",
    REVOKED: "revoked",
  },
  ORDER_STATUS: {
    DRAFT: "draft",
    PAID: "paid",
    PARTIALLY_REFUNDED: "partially_refunded",
    PENDING: "pending",
    REFUNDED: "refunded",
    VOID: "void",
  },
  ORGANIZATION_SLUG: "saasyland",
  PAGE_SIZE: 100,
  PRICE: {
    CURRENCY: "usd",
    MINIMUM_AMOUNT: 50,
    SNAPSHOT_CACHE_SECONDS: 300,
    SNAPSHOT_KEY: "polar:prices",
    TYPE: {
      CUSTOM: "custom",
      FIXED: "fixed",
      METERED_TIERS: "metered_tiers",
      METERED_UNIT: "metered_unit",
      SEAT_BASED: "seat_based",
      UNIT_BASED: "unit_based",
    },
    WEBHOOK_EVENTS: [
      POLAR_WEBHOOK_EVENT.DISCOUNT_CREATED,
      POLAR_WEBHOOK_EVENT.DISCOUNT_DELETED,
      POLAR_WEBHOOK_EVENT.DISCOUNT_UPDATED,
      POLAR_WEBHOOK_EVENT.PRODUCT_CREATED,
      POLAR_WEBHOOK_EVENT.PRODUCT_UPDATED,
    ],
  },
  PRODUCT: {
    MUTATION_KEYS: {
      ARCHIVE: ["polar", "archivePolarProduct"],
      CREATE: ["polar", "createPolarProduct"],
      UPDATE: ["polar", "updatePolarProduct"],
    },
    NAME_MIN_LENGTH: 3,
    PATH: "products",
    QUERY_KEY: ["polar", "getPolarProducts"],
    SORTING: {
      NAME: "name",
    },
    STATUS: PRODUCT_STATUS,
    STATUSES: [PRODUCT_STATUS.PUBLIC, PRODUCT_STATUS.PRIVATE, PRODUCT_STATUS.DRAFT, PRODUCT_STATUS.ARCHIVED],
    VALIDATION: {
      DESCRIPTION_REQUIRED: "descriptionRequired",
      NAME_TOO_SHORT: "nameTooShort",
      PRICE_TOO_LOW: "priceTooLow",
    },
    VISIBILITIES: [PRODUCT_STATUS.PUBLIC, PRODUCT_STATUS.PRIVATE, PRODUCT_STATUS.DRAFT],
  },
  RECURRING_INTERVAL: {
    DAY: "day",
    MONTH: "month",
    WEEK: "week",
    YEAR: "year",
  },
  REFUND: {
    REASON: REFUND_REASON,
    REASONS: [
      REFUND_REASON.CUSTOMER_REQUEST,
      REFUND_REASON.SATISFACTION_GUARANTEE,
      REFUND_REASON.DUPLICATE,
      REFUND_REASON.SERVICE_DISRUPTION,
      REFUND_REASON.FRAUDULENT,
      REFUND_REASON.OTHER,
    ],
    STATUS: {
      SUCCEEDED: "succeeded",
    },
  },
  REGIONAL_COUNTRIES_SEPARATOR: ",",
  REQUEST_TIMEOUT_SECONDS: 3,
  SCOPE,
  SERVER_BY_ENVIRONMENT: {
    [ENVIRONMENT.NAME.DEVELOPMENT]: POLAR_SERVER.SANDBOX,
    [ENVIRONMENT.NAME.PREVIEW]: POLAR_SERVER.SANDBOX,
    [ENVIRONMENT.NAME.PRODUCTION]: POLAR_SERVER.PRODUCTION,
  },
  SITE_SCOPE_USES: new Map<string, string>([
    [
      SCOPE.DISCOUNTS,
      ", which the deployed site needs too: the site reads the regional prices from the regional discounts with it (readPolarPrices)",
    ],
    [
      SCOPE.PRODUCTS,
      ", which the deployed site needs too: the site reads every price it shows with it (readPolarPrices), and the admin product catalogue and the dashboard's product count list the products with it (getPolarProducts)",
    ],
  ]),
  SUBSCRIPTION_STATUS: {
    ACTIVE: "active",
    CANCELED: "canceled",
    INCOMPLETE: "incomplete",
    INCOMPLETE_EXPIRED: "incomplete_expired",
    PAST_DUE: "past_due",
    PAUSED: "paused",
    TRIALING: "trialing",
    TRIAL_ENDED: "trial_ended",
    UNPAID: "unpaid",
  },
  TAX_BEHAVIOR: {
    EXCLUSIVE: "exclusive",
    INCLUSIVE: "inclusive",
    LOCATION: "location",
  },
  WEBHOOK_FORMAT: {
    RAW: "raw",
    SLACK: "slack",
  },
} as const
