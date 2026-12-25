export const ANALYTICS_DATASET = "saasyland_page_views"

export const ANALYTICS_EVENT = {
  CHECKOUT_STARTED: "checkout_started",
  PAGE_VIEW: "page_view",
} as const

export type AnalyticsEvent = (typeof ANALYTICS_EVENT)[keyof typeof ANALYTICS_EVENT]

export const ANALYTICS_FIELDS = [
  "host",
  "path",
  "locale",
  "entrance",
  "referrer",
  "utmSource",
  "utmMedium",
  "utmCampaign",
  "country",
  "tier",
] as const

export type AnalyticsField = (typeof ANALYTICS_FIELDS)[number]

export const ANALYTICS_COLUMNS = [...ANALYTICS_FIELDS, "event"] as const

export type AnalyticsColumn = (typeof ANALYTICS_COLUMNS)[number]

export type AnalyticsFields = Readonly<Record<AnalyticsField, string>>

export const ANALYTICS_ENTRANCE = {
  FIRST_PAGE: "1",
  LATER_PAGE: "0",
} as const

export const ANALYTICS_TEXT_MAX_LENGTH = 64

export const ANALYTICS_SQL_API_ORIGIN = "https://api.cloudflare.com"

export const ANALYTICS_REQUEST_TIMEOUT_MS = 10_000

export const ANALYTICS_STATUS = {
  READY: "ready",
  UNAVAILABLE: "unavailable",
  UNCONFIGURED: "unconfigured",
} as const
