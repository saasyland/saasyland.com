import { describe, expect, it } from "vite-plus/test"

import {
  DEFAULT_PERIOD,
  DEFAULT_TIME_RANGE,
  PERIODS,
  PERIOD_DAYS,
  TIME_BUCKET,
  TIME_RANGE,
  TIME_RANGES,
} from "~/src/modules/_core/constants/time-series"
import { bucketKey, periodSchema, pointsOf, previousTimeSeries, timeRangeSchema, timeSeries } from "~/src/modules/_core/utils/time-series"

const NOW = new Date("2026-03-01T00:30:00.000Z")

const isoDays = (dates: readonly Date[]): string[] => dates.map((date) => date.toISOString().slice(0, 10))

describe("time series", () => {
  it("ends the last 7 days on today's UTC day, across the end of February", () => {
    const series = timeSeries({ now: NOW, range: TIME_RANGE.LAST_7_DAYS })

    expect(series.bucket).toBe(TIME_BUCKET.DAY)
    expect(isoDays(series.starts)).toStrictEqual([
      "2026-02-23",
      "2026-02-24",
      "2026-02-25",
      "2026-02-26",
      "2026-02-27",
      "2026-02-28",
      "2026-03-01",
    ])

    const [firstDayStart] = series.starts

    expect(series.since).toStrictEqual(firstDayStart)
  })

  it("covers 30 UTC days", () => {
    const series = timeSeries({ now: NOW, range: TIME_RANGE.LAST_30_DAYS })

    expect(series.starts).toHaveLength(30)
    expect(series.since).toStrictEqual(new Date("2026-01-31T00:00:00.000Z"))
  })

  it("covers 12 UTC months, this one included, across the turn of the year", () => {
    const series = timeSeries({ now: NOW, range: TIME_RANGE.LAST_12_MONTHS })

    expect(series.bucket).toBe(TIME_BUCKET.MONTH)
    expect(series.starts.map((start) => bucketKey({ bucket: series.bucket, start }))).toStrictEqual([
      "2025-04",
      "2025-05",
      "2025-06",
      "2025-07",
      "2025-08",
      "2025-09",
      "2025-10",
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
      "2026-03",
    ])
    expect(series.since).toStrictEqual(new Date("2025-04-01T00:00:00.000Z"))
  })

  it("covers 90 UTC days by the day", () => {
    const series = timeSeries({ now: NOW, range: TIME_RANGE.LAST_90_DAYS })

    expect(series.bucket).toBe(TIME_BUCKET.DAY)
    expect(series.starts).toHaveLength(PERIOD_DAYS[TIME_RANGE.LAST_90_DAYS])
    expect(series.since).toStrictEqual(new Date("2025-12-02T00:00:00.000Z"))

    const [lastDayStart] = series.starts.toReversed()

    expect(lastDayStart).toStrictEqual(new Date("2026-03-01T00:00:00.000Z"))
  })

  it("ends the previous period on the day before the current one starts, as long as the current one", () => {
    for (const period of PERIODS) {
      const current = timeSeries({ now: NOW, range: period })
      const previous = previousTimeSeries({ now: NOW, range: period })

      expect(previous.starts).toHaveLength(PERIOD_DAYS[period])
      expect(previous.bucket).toBe(current.bucket)

      const [firstDayStart] = previous.starts
      const [lastDayStart] = previous.starts.toReversed()

      expect(previous.since).toStrictEqual(firstDayStart)
      expect(lastDayStart?.getTime()).toBeLessThan(current.since.getTime())
    }

    expect(isoDays(previousTimeSeries({ now: NOW, range: TIME_RANGE.LAST_7_DAYS }).starts)).toStrictEqual([
      "2026-02-16",
      "2026-02-17",
      "2026-02-18",
      "2026-02-19",
      "2026-02-20",
      "2026-02-21",
      "2026-02-22",
    ])
    expect(previousTimeSeries({ now: NOW, range: TIME_RANGE.LAST_12_MONTHS }).since).toStrictEqual(new Date("2024-04-01T00:00:00.000Z"))
  })

  it("names a bucket the way SQLite's strftime does", () => {
    expect(bucketKey({ bucket: TIME_BUCKET.DAY, start: new Date("2026-03-01T00:00:00.000Z") })).toBe("2026-03-01")
    expect(bucketKey({ bucket: TIME_BUCKET.MONTH, start: new Date("2026-03-01T00:00:00.000Z") })).toBe("2026-03")
  })

  it("places each value in its bucket and fills the empty ones with zero", () => {
    const series = timeSeries({ now: NOW, range: TIME_RANGE.LAST_7_DAYS })

    expect(pointsOf({ series, values: new Map([["2026-02-28", 4]]) }).map(({ value }) => value)).toStrictEqual([0, 0, 0, 0, 0, 4, 0])
  })

  it("accepts the three periods and defaults to the last 30 days", () => {
    expect(TIME_RANGES.map((range) => timeRangeSchema.parse({ range }).range)).toStrictEqual([...TIME_RANGES])
    expect(timeRangeSchema.parse({})).toStrictEqual({ range: DEFAULT_TIME_RANGE })
    expect(timeRangeSchema.safeParse({ range: "1y" }).success).toBe(false)
  })

  it("accepts the dashboard's periods and defaults to the last 30 days", () => {
    expect(PERIODS.map((period) => periodSchema.parse({ period }).period)).toStrictEqual([...PERIODS])
    expect(periodSchema.parse({})).toStrictEqual({ period: DEFAULT_PERIOD })
    expect(periodSchema.safeParse({ period: TIME_RANGE.LAST_12_MONTHS }).success).toBe(false)
  })
})
