const BUCKET = {
  DAY: "day",
  MONTH: "month",
} as const

const RANGE = {
  LAST_12_MONTHS: "12m",
  LAST_30_DAYS: "30d",
  LAST_7_DAYS: "7d",
  LAST_90_DAYS: "90d",
} as const

export const TIME_SERIES = {
  BUCKET,
  DEFAULT_PERIOD: RANGE.LAST_30_DAYS,
  DEFAULT_RANGE: RANGE.LAST_30_DAYS,
  PERIODS: [RANGE.LAST_7_DAYS, RANGE.LAST_30_DAYS, RANGE.LAST_90_DAYS],
  RANGE,
  RANGES: [RANGE.LAST_7_DAYS, RANGE.LAST_30_DAYS, RANGE.LAST_12_MONTHS],
  RANGE_BUCKETS: {
    [RANGE.LAST_7_DAYS]: { bucket: BUCKET.DAY, count: 7 },
    [RANGE.LAST_30_DAYS]: { bucket: BUCKET.DAY, count: 30 },
    [RANGE.LAST_90_DAYS]: { bucket: BUCKET.DAY, count: 90 },
    [RANGE.LAST_12_MONTHS]: { bucket: BUCKET.MONTH, count: 12 },
  },
} as const
