import { TIME_RANGE } from "~/src/modules/_core/constants/time-series"

export const ANALYTICS_RANGES = [TIME_RANGE.LAST_7_DAYS, TIME_RANGE.LAST_30_DAYS] as const

export const ANALYTICS_TOP_ROWS = 10

export const TRAFFIC_FIGURES = ["views", "visits"] as const

export const TRAFFIC_BREAKDOWN = {
  COUNTRIES: "countries",
  PAGES: "pages",
  SOURCES: "sources",
} as const

export const TRAFFIC_BREAKDOWNS = [TRAFFIC_BREAKDOWN.PAGES, TRAFFIC_BREAKDOWN.SOURCES, TRAFFIC_BREAKDOWN.COUNTRIES] as const

export const FUNNEL_STEPS = ["visits", "signUps", "accounts", "verified", "checkouts", "orders", "activated", "generated"] as const

export const RETENTION_SHARES = ["activated", "generated", "active"] as const

export const CHURN_FIGURES = ["subscriptions", "cancelling", "refunds"] as const
