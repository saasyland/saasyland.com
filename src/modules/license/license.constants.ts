import { POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"

import { APP_SLUG } from "~/src/presentation/branding"

const EMAIL_PURPOSE = {
  PURCHASE_CONFIRMATION: "purchase-confirmation",
  REFUND_NOTICE: "refund-notice",
  REVOCATION_NOTICE: "revocation-notice",
  UNMATCHED_ORDER_ALERT: "unmatched-order-alert",
  UPGRADE_REFUND_NOTICE: "upgrade-refund-notice",
  UPGRADE_REVOCATION_NOTICE: "upgrade-revocation-notice",
} as const

const PURCHASE_STEP = {
  ACCOUNT: 1,
  PAYMENT: 2,
} as const

const STATUS = {
  ACTIVE: "active",
  REFUNDED: "refunded",
  REVOKED: "revoked",
} as const

const TIER = {
  AGENCY: "agency",
  COMPLETE: "complete",
  CORE: "core",
} as const

export const LICENSE = {
  ACTIVATIONS_STALE_MS: 60_000,
  ACTIVATIONS_TIMEOUT_SECONDS: 3,
  ACTIVATION_LIMITS: {
    [TIER.AGENCY]: 20,
    [TIER.COMPLETE]: 5,
    [TIER.CORE]: 3,
  },
  ACTIVATION_LOCK: { ATTEMPTS: 40, KIND: "cli-activation", POLL_MS: 250, SECONDS: 10 },
  ACTIVATION_TIMEOUT_MS: 60_000,
  ADDRESS_RATE_LIMIT_PREFIX: "cli:address:",
  API: {
    BODY_MAX_BYTES: 16_000,
    ENDPOINTS: ["LICENSE", "ACTIVATE", "VALIDATE", "BUNDLE", "DEACTIVATE"],
    RETRY_AFTER_SECONDS: 30,
  },
  ASSIGNMENT_VALIDATION: {
    ACCOUNT_REQUIRED: "accountRequired",
  },
  BUNDLE: {
    ARCHIVE_EXTENSION: ".json.gz",
    BINDING: "BUNDLES",
    CONTENT_TYPE: "application/gzip",
    EXPIRY_RADIX: 36,
    METADATA: {
      SHA256: "sha256",
    },
    SIGNING_INFO: `${APP_SLUG}:cli-bundle`,
  },
  CHECKOUT_FIELD: {
    WITHDRAWAL_CONSENT: "withdrawal_consent",
  },
  CHECKOUT_METADATA: {
    UPGRADE_FROM_ORDER: "upgrade_from_order",
    UPGRADE_FROM_TIER: "upgrade_from_tier",
  },
  COUNTRY_CODE_PATTERN: /^[A-Z]{2}$/u,
  COURSE_TIERS: [TIER.COMPLETE, TIER.AGENCY],
  CURRENCY_CODE_PATTERN: /^[A-Z]{3}$/u,
  EMAIL_PURPOSE,
  FIRST_USE: {
    LESSON: "lesson",
    TEMPLATES: "templates",
  },
  ILLUSTRATIVE_HOURLY_RATE: 150,
  KEY: {
    MASK: "•",
    MASK_CHARACTER: /[^-](?=.{4})/gu,
    PENDING: "pending",
    RATE_LIMIT_PREFIX: "cli:key:",
    REDACTED: "[licence key]",
    REPLACEMENT_LOCK: { ATTEMPTS: 40, KIND: "licence-key-replacement", POLL_MS: 250, SECONDS: 10 },
    WAIT_MS: 60_000,
  },
  MUTATION_KEYS: {
    ASSIGN_ORDER: ["license", "assignUnlicensedOrder"],
    DEACTIVATE: ["license", "deactivateLicense"],
    REPLACE_KEY: ["license", "replaceLicenseKey"],
    RESEND_CONFIRMATION: ["license", "resendPurchaseConfirmation"],
    REVOKE: ["license", "revokeUserLicense"],
    START_CHECKOUT: ["license", "startCheckout"],
  },
  OFFERED_COURSE_TIER: TIER.COMPLETE,
  POLAR_PRODUCT_ID_VARIABLES: {
    [TIER.AGENCY]: "POLAR_PRODUCT_ID_AGENCY",
    [TIER.COMPLETE]: "POLAR_PRODUCT_ID_COMPLETE",
    [TIER.CORE]: "POLAR_PRODUCT_ID_CORE",
  },
  POLL_MS: {
    ACTIVATION: 2000,
    KEY: 2000,
    SETUP: 5000,
  },
  PPP: {
    ATTRIBUTE: "data-ppp",
    CHOICE_EVENT: "regional-pricing-choice",
    COOKIE: "regional_pricing",
    DECLINED: "off",
    PERCENT: 100,
    TIERS: [
      { countries: ["CY", "EE", "GR", "KR", "LT", "LV", "PT", "TW"], multiplier: 0.8 },
      { countries: ["BG", "BR", "CL", "CZ", "HU", "MX", "MY", "PL", "RO", "SK", "ZA"], multiplier: 0.7 },
      { countries: ["CO", "ID", "IN", "PE", "PH", "TH", "TR", "VN"], multiplier: 0.6 },
      { countries: ["BD", "EG", "KE", "MA", "NG", "PK", "UA"], multiplier: 0.5 },
    ],
  },
  PURCHASE_STEP,
  PURCHASE_STEP_COUNT: Object.keys(PURCHASE_STEP).length,
  QUERY_KEYS: {
    ACTIVATIONS: ["license", "activations"],
    ALL: ["license"],
    COUNTS: ["license", "getLicenseCounts"],
    CURRENT: ["license", "current"],
    KEY: ["license", "key"],
    UNLICENSED_ORDERS: ["license", "getUnlicensedOrders"],
    UPGRADE_PRICE: ["license", "upgradePrice"],
    USER: ["license", "getUserLicense"],
    USER_ACTIVATIONS: ["license", "getUserActivations"],
  },
  REFUND_ELIGIBILITY: {
    EXPIRED: "expired",
    REFUNDABLE: "refundable",
    STATUTORY_WITHDRAWAL: "statutoryWithdrawal",
    USED: "used",
  },
  REGION_NAME_OPTIONS: { fallback: "code", type: "region" },
  REVOCATION_NOTICE_PURPOSES: {
    [STATUS.REFUNDED]: EMAIL_PURPOSE.REFUND_NOTICE,
    [STATUS.REVOKED]: EMAIL_PURPOSE.REVOCATION_NOTICE,
  },
  REVOKED_STATUSES: [STATUS.REVOKED, STATUS.REFUNDED],
  STATUS,
  STATUSES: [STATUS.ACTIVE, STATUS.REVOKED, STATUS.REFUNDED],
  TIER,
  TIERS: [TIER.CORE, TIER.COMPLETE, TIER.AGENCY],
  TIER_PRICE_SLOT: {
    HOURS: "data-tier-hours",
    OFFERS: "data-tier-offers",
    PRICE: "data-tier-price",
    REGION: "data-regional-region",
    REGIONAL_DISCOUNT: "data-regional-discount",
    REGIONAL_PRICE: "data-tier-regional-price",
    REGIONAL_TEXT: "data-regional-text",
    STAMP: "data-tier-prices",
  },
  UPGRADE_NOTICE: {
    [STATUS.REFUNDED]: "upgradeRefunded",
    [STATUS.REVOKED]: "upgradeRevoked",
  },
  UPGRADE_NOTICE_PURPOSES: {
    [STATUS.REFUNDED]: EMAIL_PURPOSE.UPGRADE_REFUND_NOTICE,
    [STATUS.REVOKED]: EMAIL_PURPOSE.UPGRADE_REVOCATION_NOTICE,
  },
  USER_DETAILS: ["tier", "status", "machineLimit", "purchasedAt", "withdrawalConsent", "firstActivation", "firstDownload", "firstLesson"],
  WEBHOOK_EVENTS: {
    onBenefitGrantCreated: POLAR_WEBHOOK_EVENT.BENEFIT_GRANT_CREATED,
    onBenefitGrantRevoked: POLAR_WEBHOOK_EVENT.BENEFIT_GRANT_REVOKED,
    onDisputeCreated: POLAR_WEBHOOK_EVENT.DISPUTE_CREATED,
    onDisputeUpdated: POLAR_WEBHOOK_EVENT.DISPUTE_UPDATED,
    onOrderPaid: POLAR_WEBHOOK_EVENT.ORDER_PAID,
    onOrderRefunded: POLAR_WEBHOOK_EVENT.ORDER_REFUNDED,
  },
} as const
