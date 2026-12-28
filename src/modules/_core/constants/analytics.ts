import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"

const TRAFFIC_BREAKDOWN = {
  COUNTRIES: "countries",
  PAGES: "pages",
  SOURCES: "sources",
} as const

export const ANALYTICS = {
  CHURN_FIGURES: ["subscriptions", "cancelling", "refunds"],
  FUNNEL_STEPS: ["visits", "signUps", "accounts", "verified", "checkouts", "orders", "activated", "generated"],
  RANGES: [TIME_SERIES.RANGE.LAST_7_DAYS, TIME_SERIES.RANGE.LAST_30_DAYS],
  RETENTION_SHARES: ["activated", "generated", "active"],
  TOP_ROWS: 10,
  TRAFFIC: {
    BREAKDOWN: TRAFFIC_BREAKDOWN,
    BREAKDOWNS: [TRAFFIC_BREAKDOWN.PAGES, TRAFFIC_BREAKDOWN.SOURCES, TRAFFIC_BREAKDOWN.COUNTRIES],
    FIGURES: ["views", "visits"],
  },
} as const
