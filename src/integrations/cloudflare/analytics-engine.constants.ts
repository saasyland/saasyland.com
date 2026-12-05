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

export type AnalyticsFields = Readonly<Record<AnalyticsField, string>>

export const ANALYTICS_ENTRANCE = {
  FIRST_PAGE: "1",
  LATER_PAGE: "0",
} as const

export const ANALYTICS_TEXT_MAX_LENGTH = 64

export const ANALYTICS_SQL_API_ORIGIN = "https://api.cloudflare.com"

export const analyticsSqlPath = (accountId: string): string => `/client/v4/accounts/${accountId}/analytics_engine/sql`

export const analyticsColumn = (field: AnalyticsField): string => `blob${String(ANALYTICS_FIELDS.indexOf(field) + 1)}`
