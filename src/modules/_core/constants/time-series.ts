export const TIME_RANGE = {
  LAST_12_MONTHS: "12m",
  LAST_30_DAYS: "30d",
  LAST_7_DAYS: "7d",
  LAST_90_DAYS: "90d",
} as const

export const TIME_RANGES = [TIME_RANGE.LAST_7_DAYS, TIME_RANGE.LAST_30_DAYS, TIME_RANGE.LAST_12_MONTHS] as const

export type TimeRange = (typeof TIME_RANGES)[number]

export const DEFAULT_TIME_RANGE: TimeRange = TIME_RANGE.LAST_30_DAYS

export const PERIODS = [TIME_RANGE.LAST_7_DAYS, TIME_RANGE.LAST_30_DAYS, TIME_RANGE.LAST_90_DAYS] as const

export type Period = (typeof PERIODS)[number]

export const DEFAULT_PERIOD: Period = TIME_RANGE.LAST_30_DAYS

export const TIME_BUCKET = {
  DAY: "day",
  MONTH: "month",
} as const

export type TimeBucket = (typeof TIME_BUCKET)[keyof typeof TIME_BUCKET]

const DAYS_IN_WEEK = 7

const DAYS_IN_MONTH = 30

const DAYS_IN_QUARTER = 90

export const MONTHS_IN_RANGE = 12

export const PERIOD_DAYS = {
  [TIME_RANGE.LAST_7_DAYS]: DAYS_IN_WEEK,
  [TIME_RANGE.LAST_30_DAYS]: DAYS_IN_MONTH,
  [TIME_RANGE.LAST_90_DAYS]: DAYS_IN_QUARTER,
} as const satisfies Record<Period, number>

export type SeriesRange = TimeRange | Period

export const TIME_RANGE_BUCKETS = {
  [TIME_RANGE.LAST_7_DAYS]: { bucket: TIME_BUCKET.DAY, count: DAYS_IN_WEEK },
  [TIME_RANGE.LAST_30_DAYS]: { bucket: TIME_BUCKET.DAY, count: DAYS_IN_MONTH },
  [TIME_RANGE.LAST_90_DAYS]: { bucket: TIME_BUCKET.DAY, count: DAYS_IN_QUARTER },
  [TIME_RANGE.LAST_12_MONTHS]: { bucket: TIME_BUCKET.MONTH, count: MONTHS_IN_RANGE },
} as const satisfies Record<SeriesRange, { readonly bucket: TimeBucket; readonly count: number }>

export const BUCKET_SQL_FORMATS = {
  [TIME_BUCKET.DAY]: "%Y-%m-%d",
  [TIME_BUCKET.MONTH]: "%Y-%m",
} as const satisfies Record<TimeBucket, string>
