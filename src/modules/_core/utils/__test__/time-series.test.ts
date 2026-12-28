import { describe, expect, it } from "vite-plus/test"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { pointsOf, previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { timeSeriesZodSchemas } from "~/src/modules/_core/zod/time-series"

import { isoDate } from "~/src/lib/time/iso-date"

const NOW = new Date("2026-03-01T00:30:00.000Z")

describe("time series", () => {
  it("ends the last 7 days on today's UTC day, across the end of February", () => {
    const series = timeSeries({ now: NOW, range: TIME_SERIES.RANGE.LAST_7_DAYS })

    expect(series.bucket).toBe(TIME_SERIES.BUCKET.DAY)
    expect(series.starts).toStrictEqual(["2026-02-23", "2026-02-24", "2026-02-25", "2026-02-26", "2026-02-27", "2026-02-28", "2026-03-01"])
    expect(series.since).toStrictEqual(new Date("2026-02-23T00:00:00.000Z"))
  })

  it("covers 30 UTC days", () => {
    const series = timeSeries({ now: NOW, range: TIME_SERIES.RANGE.LAST_30_DAYS })

    expect(series.starts).toHaveLength(30)
    expect(series.since).toStrictEqual(new Date("2026-01-31T00:00:00.000Z"))
  })

  it("covers 12 UTC months, this one included, across the turn of the year", () => {
    const series = timeSeries({ now: NOW, range: TIME_SERIES.RANGE.LAST_12_MONTHS })

    expect(series.bucket).toBe(TIME_SERIES.BUCKET.MONTH)
    expect(series.starts).toStrictEqual([
      "2025-04-01",
      "2025-05-01",
      "2025-06-01",
      "2025-07-01",
      "2025-08-01",
      "2025-09-01",
      "2025-10-01",
      "2025-11-01",
      "2025-12-01",
      "2026-01-01",
      "2026-02-01",
      "2026-03-01",
    ])
    expect(series.since).toStrictEqual(new Date("2025-04-01T00:00:00.000Z"))
  })

  it("covers 90 UTC days by the day", () => {
    const series = timeSeries({ now: NOW, range: TIME_SERIES.RANGE.LAST_90_DAYS })

    expect(series.bucket).toBe(TIME_SERIES.BUCKET.DAY)
    expect(series.starts).toHaveLength(TIME_SERIES.RANGE_BUCKETS[TIME_SERIES.RANGE.LAST_90_DAYS].count)
    expect(series.since).toStrictEqual(new Date("2025-12-02T00:00:00.000Z"))
    expect(series.starts).toContain("2026-03-01")
  })

  it("ends the previous period on the day before the current one starts, as long as the current one", () => {
    for (const period of TIME_SERIES.PERIODS) {
      const current = timeSeries({ now: NOW, range: period })
      const previous = previousTimeSeries({ now: NOW, range: period })

      expect(previous.starts).toHaveLength(TIME_SERIES.RANGE_BUCKETS[period].count)
      expect(previous.bucket).toBe(current.bucket)
      expect(previous.starts).toContain(isoDate(previous.since))
      expect(previous.starts.every((start) => start < isoDate(current.since))).toBe(true)
    }

    expect(previousTimeSeries({ now: NOW, range: TIME_SERIES.RANGE.LAST_7_DAYS }).starts).toStrictEqual([
      "2026-02-16",
      "2026-02-17",
      "2026-02-18",
      "2026-02-19",
      "2026-02-20",
      "2026-02-21",
      "2026-02-22",
    ])
    expect(previousTimeSeries({ now: NOW, range: TIME_SERIES.RANGE.LAST_12_MONTHS }).since).toStrictEqual(
      new Date("2024-04-01T00:00:00.000Z"),
    )
  })

  it("places each value in its bucket and fills the empty ones with zero", () => {
    const series = timeSeries({ now: NOW, range: TIME_SERIES.RANGE.LAST_7_DAYS })

    expect(pointsOf({ series, values: new Map([["2026-02-28", 4]]) }).map(({ value }) => value)).toStrictEqual([0, 0, 0, 0, 0, 4, 0])
  })

  it("accepts the three periods and defaults to the last 30 days", () => {
    expect(TIME_SERIES.RANGES.map((range) => timeSeriesZodSchemas.timeRange.parse({ range }).range)).toStrictEqual([...TIME_SERIES.RANGES])
    expect(timeSeriesZodSchemas.timeRange.parse({})).toStrictEqual({ range: TIME_SERIES.DEFAULT_RANGE })
    expect(timeSeriesZodSchemas.timeRange.safeParse({ range: "1y" }).success).toBe(false)
  })

  it("accepts the dashboard's periods and defaults to the last 30 days", () => {
    expect(TIME_SERIES.PERIODS.map((period) => timeSeriesZodSchemas.period.parse({ period }).period)).toStrictEqual([
      ...TIME_SERIES.PERIODS,
    ])
    expect(timeSeriesZodSchemas.period.parse({})).toStrictEqual({ period: TIME_SERIES.DEFAULT_PERIOD })
    expect(timeSeriesZodSchemas.period.safeParse({ period: TIME_SERIES.RANGE.LAST_12_MONTHS }).success).toBe(false)
  })
})
