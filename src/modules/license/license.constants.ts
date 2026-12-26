import type { models } from "@polar-sh/sdk/2026-10"
import type { API_ENDPOINT, Api } from "@saasyland/stack/api"

import { POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"

import type { CountryCode } from "~/src/modules/_core/constants/country"
import { BYTES_PER_KILOBYTE } from "~/src/modules/_core/constants/file-size"

import { APP_SLUG } from "~/src/presentation/branding"

export const BUNDLE_ARCHIVE_EXTENSION = ".json.gz"
export const BUNDLE_BINDING = "BUNDLES"
export const BUNDLE_CONTENT_TYPE = "application/gzip"
export const BUNDLE_EXPIRY_RADIX = 36

export const BUNDLE_METADATA = {
  SHA256: "sha256",
} as const

export const BUNDLE_SIGNING_INFO = `${APP_SLUG}:cli-bundle`
export const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/u
export const COURSES_STEP_NAMESPACE = "purchase-email.courses"
export const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/u

export const FIRST_USE = {
  LESSON: "lesson",
  TEMPLATES: "templates",
} as const

export type FirstUse = (typeof FIRST_USE)[keyof typeof FIRST_USE]

export const ILLUSTRATIVE_HOURLY_RATE = 150
export const KEY_MASK = "•"
export const LICENSE_ACTIVATIONS_STALE_MS = 60_000
export const LICENSE_ACTIVATIONS_TIMEOUT_SECONDS = 3
export const LICENSE_ACTIVATION_LOCK = { ATTEMPTS: 40, KIND: "cli-activation", POLL_MS: 250, SECONDS: 10 } as const
export const LICENSE_API_BODY_MAX_KILOBYTES = 16
export const LICENSE_API_BODY_MAX_BYTES = LICENSE_API_BODY_MAX_KILOBYTES * BYTES_PER_KILOBYTE

export const LICENSE_API_ENDPOINTS = [
  "LICENSE",
  "ACTIVATE",
  "VALIDATE",
  "BUNDLE",
  "DEACTIVATE",
] as const satisfies readonly (keyof typeof API_ENDPOINT)[]

export const LICENSE_API_RETRY_AFTER_SECONDS = 30

export const LICENSE_ASSIGNMENT_VALIDATION = {
  ACCOUNT_REQUIRED: "accountRequired",
} as const

export const LICENSE_CHECKOUT_FIELD = {
  WITHDRAWAL_CONSENT: "withdrawal_consent",
} as const

export const LICENSE_CHECKOUT_METADATA = {
  UPGRADE_FROM_ORDER: "upgrade_from_order",
  UPGRADE_FROM_TIER: "upgrade_from_tier",
} as const

export const LICENSE_EMAIL_PURPOSE = {
  PURCHASE_CONFIRMATION: "purchase-confirmation",
  REFUND_NOTICE: "refund-notice",
  REVOCATION_NOTICE: "revocation-notice",
  UNMATCHED_ORDER_ALERT: "unmatched-order-alert",
  UPGRADE_REFUND_NOTICE: "upgrade-refund-notice",
  UPGRADE_REVOCATION_NOTICE: "upgrade-revocation-notice",
} as const

export const LICENSE_KEY_PENDING = "pending"
export const LICENSE_KEY_REPLACEMENT_LOCK = { ATTEMPTS: 40, KIND: "licence-key-replacement", POLL_MS: 250, SECONDS: 10 } as const
export const LICENSE_KEY_REPLACEMENT_RATE_LIMIT_KIND = "replace-licence-key"
export const LICENSE_KEY_WAIT_MS = 60_000

export const LICENSE_MUTATION_KEYS = {
  ASSIGN_ORDER: ["license", "assignUnlicensedOrder"],
  DEACTIVATE: ["license", "deactivateLicense"],
  REPLACE_KEY: ["license", "replaceLicenseKey"],
  RESEND_CONFIRMATION: ["license", "resendPurchaseConfirmation"],
  REVOKE: ["license", "revokeUserLicense"],
  START_CHECKOUT: ["license", "startCheckout"],
} as const

export const LICENSE_NAMESPACE = "pages.license"

export const LICENSE_POLL_MS = {
  KEY: 2000,
  SETUP: 5000,
} as const

export const LICENSE_QUERY_KEYS = {
  ACTIVATIONS: ["license", "activations"],
  ALL: ["license"],
  COUNTS: ["license", "getLicenseCounts"],
  CURRENT: ["license", "current"],
  KEY: ["license", "key"],
  UNLICENSED_ORDERS: ["license", "getUnlicensedOrders"],
  UPGRADE_PRICE: ["license", "upgradePrice"],
  USER: ["license", "getUserLicense"],
  USER_ACTIVATIONS: ["license", "getUserActivations"],
} as const

export const LICENSE_STAFF_RATE_LIMIT_KIND = {
  ASSIGN_ORDER: "assign-unlicensed-order",
  RESEND_CONFIRMATION: "resend-purchase-confirmation",
  REVOKE: "revoke-user-license",
} as const

export const LICENSE_STATUS = {
  ACTIVE: "active",
  REFUNDED: "refunded",
  REVOKED: "revoked",
} as const

export const LICENSE_STATUSES = [LICENSE_STATUS.ACTIVE, LICENSE_STATUS.REVOKED, LICENSE_STATUS.REFUNDED] as const

export type LicenseStatus = (typeof LICENSE_STATUSES)[number]

export const LICENSE_TIER = {
  AGENCY: "agency",
  COMPLETE: "complete",
  CORE: "core",
} as const satisfies Record<string, Api["tier"]>

export const COURSE_LICENSE_TIERS: readonly LicenseTier[] = [LICENSE_TIER.COMPLETE, LICENSE_TIER.AGENCY]

export const LICENSE_ACTIVATION_LIMITS = {
  [LICENSE_TIER.AGENCY]: 20,
  [LICENSE_TIER.COMPLETE]: 5,
  [LICENSE_TIER.CORE]: 3,
} as const satisfies Record<Api["tier"], number>

export const LICENSE_TIERS = [LICENSE_TIER.CORE, LICENSE_TIER.COMPLETE, LICENSE_TIER.AGENCY] as const

export type LicenseTier = (typeof LICENSE_TIERS)[number]

export const LICENSE_UPGRADE_NOTICE = {
  [LICENSE_STATUS.REFUNDED]: "upgradeRefunded",
  [LICENSE_STATUS.REVOKED]: "upgradeRevoked",
} as const satisfies Record<RevokedLicenseStatus, string>

export type LicenseUpgradeNotice = (typeof LICENSE_UPGRADE_NOTICE)[RevokedLicenseStatus]

export const LICENSE_WEBHOOK_EVENTS = {
  onBenefitGrantCreated: "benefit_grant.created",
  onBenefitGrantRevoked: "benefit_grant.revoked",
  onDisputeCreated: "dispute.created",
  onDisputeUpdated: "dispute.updated",
  onOrderPaid: POLAR_WEBHOOK_EVENT.ORDER_PAID,
  onOrderRefunded: POLAR_WEBHOOK_EVENT.ORDER_REFUNDED,
} as const satisfies Record<string, models.WebhookEventType>

export const MASKED_KEY_CHARACTER = /[^-](?=.{4})/gu
export const OFFERED_COURSE_TIER = LICENSE_TIER.COMPLETE

export const POLAR_PRODUCT_ID_VARIABLES = {
  [LICENSE_TIER.AGENCY]: "POLAR_PRODUCT_ID_AGENCY",
  [LICENSE_TIER.COMPLETE]: "POLAR_PRODUCT_ID_COMPLETE",
  [LICENSE_TIER.CORE]: "POLAR_PRODUCT_ID_CORE",
} as const satisfies Record<LicenseTier, string>

export const PPP_ATTRIBUTE = "data-ppp"
export const PPP_CHOICE_EVENT = "regional-pricing-choice"
export const PPP_COOKIE = "regional_pricing"
export const PPP_DECLINED = "off"
export const PPP_PERCENT = 100

export const PPP_TIERS = [
  { countries: ["CY", "EE", "GR", "KR", "LT", "LV", "PT", "TW"], multiplier: 0.8 },
  { countries: ["BG", "BR", "CL", "CZ", "HU", "MX", "MY", "PL", "RO", "SK", "ZA"], multiplier: 0.7 },
  { countries: ["CO", "ID", "IN", "PE", "PH", "TH", "TR", "VN"], multiplier: 0.6 },
  { countries: ["BD", "EG", "KE", "MA", "NG", "PK", "UA"], multiplier: 0.5 },
] as const satisfies readonly { countries: readonly CountryCode[]; multiplier: number }[]

export const REFUND_ELIGIBILITY = {
  EXPIRED: "expired",
  REFUNDABLE: "refundable",
  STATUTORY_WITHDRAWAL: "statutoryWithdrawal",
  USED: "used",
} as const

export const REGIONAL_DISCOUNT_FORMAT = { style: "percent" } as const
export const REGION_NAME_OPTIONS = { fallback: "code", type: "region" } as const

export const REVOCATION_NOTICE_PURPOSES = {
  [LICENSE_STATUS.REFUNDED]: LICENSE_EMAIL_PURPOSE.REFUND_NOTICE,
  [LICENSE_STATUS.REVOKED]: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE,
} as const satisfies Record<RevokedLicenseStatus, string>

export const REVOKED_LICENSE_STATUSES = [LICENSE_STATUS.REVOKED, LICENSE_STATUS.REFUNDED] as const

export type RevokedLicenseStatus = (typeof REVOKED_LICENSE_STATUSES)[number]

export const TIER_HOURS_FORMAT = { style: "unit", unit: "hour", unitDisplay: "long" } as const

export const TIER_PRICE_SLOT = {
  HOURS: "data-tier-hours",
  OFFERS: "data-tier-offers",
  PRICE: "data-tier-price",
  REGION: "data-regional-region",
  REGIONAL_DISCOUNT: "data-regional-discount",
  REGIONAL_PRICE: "data-tier-regional-price",
  REGIONAL_TEXT: "data-regional-text",
  STAMP: "data-tier-prices",
} as const

export const UPGRADE_NOTICE_PURPOSES = {
  [LICENSE_STATUS.REFUNDED]: LICENSE_EMAIL_PURPOSE.UPGRADE_REFUND_NOTICE,
  [LICENSE_STATUS.REVOKED]: LICENSE_EMAIL_PURPOSE.UPGRADE_REVOCATION_NOTICE,
} as const satisfies Record<RevokedLicenseStatus, string>
