import { TIME_SERIES } from "../../modules/_core/constants/time-series.ts"
import { APP_SLUG } from "../../presentation/branding/index.ts"
import { ROUTES } from "../../routes.ts"

export const ANALYTICS_ENGINE = {
  BUCKET_STARTS: {
    [TIME_SERIES.BUCKET.DAY]: "toStartOfDay",
    [TIME_SERIES.BUCKET.MONTH]: "toStartOfMonth",
  },
  COLUMNS: ["host", "path", "locale", "entrance", "referrer", "utmSource", "utmMedium", "utmCampaign", "country", "tier", "event"],
  CRAWLER_USER_AGENT: /bot|crawl|spider|slurp|lighthouse|headless|preview|monitor|scan/iu,
  DATASET: `${APP_SLUG}_page_views`,
  EARLIER_EVENT_INDEX: "index1",
  ENTRANCE: {
    FIRST_PAGE: "1",
    LATER_PAGE: "0",
  },
  EVENT: {
    CHECKOUT_STARTED: "checkout_started",
    PAGE_VIEW: "page_view",
  },
  ISO_DATE_FORMAT: "%Y-%m-%d",
  NO_TRAFFIC_SOURCE: { referrer: "", utmCampaign: "", utmMedium: "", utmSource: "" },
  PREFETCH_HEADERS: ["Sec-Purpose", "Purpose"],
  QUERY_KEYS: {
    ALL: ["analytics"],
    TRAFFIC: ["analytics", "traffic"],
  },
  REQUEST_TIMEOUT_MS: 10_000,
  SQL_API_ORIGIN: "https://api.cloudflare.com",
  TEXT_MAX_LENGTH: 64,
  TIER_PARAMETER: "tier",
  UNCOUNTED_SECTIONS: [ROUTES.ADMIN.INDEX, ROUTES.APP.INDEX],
  UNSAFE_SOURCE_TEXT: /[^\w.-]/gu,
} as const
