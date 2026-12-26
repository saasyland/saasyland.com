import { APP_SLUG } from "../../presentation/branding/index.ts"
import { ROUTES } from "../../routes.ts"

export type AnalyticsFields = Readonly<Record<AnalyticsField, string>>

export const ANALYTICS_DATASET = `${APP_SLUG}_page_views`

export const ANALYTICS_ENTRANCE = {
  FIRST_PAGE: "1",
  LATER_PAGE: "0",
} as const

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

export const ANALYTICS_QUERY_KEYS = {
  ALL: ["analytics"],
  TRAFFIC: ["analytics", "traffic"],
} as const

export const ANALYTICS_REQUEST_TIMEOUT_MS = 10_000
export const ANALYTICS_SQL_API_ORIGIN = "https://api.cloudflare.com"
export const ANALYTICS_TEXT_MAX_LENGTH = 64
export const CRAWLER_USER_AGENT = /bot|crawl|spider|slurp|lighthouse|headless|preview|monitor|scan/iu
export const EARLIER_EVENT_INDEX = "index1"
export const NO_TRAFFIC_SOURCE = { referrer: "", utmCampaign: "", utmMedium: "", utmSource: "" } as const
export const PREFETCH_HEADERS = ["Sec-Purpose", "Purpose"] as const
export const TIER_PARAMETER = "tier"
export const UNCOUNTED_SECTIONS = [ROUTES.ADMIN.INDEX, ROUTES.APP.INDEX] as const
export const UNSAFE_SOURCE_TEXT = /[^\w.-]/gu
