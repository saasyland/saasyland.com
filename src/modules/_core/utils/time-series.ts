import * as zod from "zod"

import {
  DEFAULT_PERIOD,
  DEFAULT_TIME_RANGE,
  PERIODS,
  type SeriesRange,
  TIME_BUCKET,
  TIME_RANGES,
  TIME_RANGE_BUCKETS,
  type TimeBucket,
} from "~/src/modules/_core/constants/time-series"

const BUCKET_KEY_LENGTHS = {
  [TIME_BUCKET.DAY]: "YYYY-MM-DD".length,
  [TIME_BUCKET.MONTH]: "YYYY-MM".length,
} as const satisfies Record<TimeBucket, number>

export const timeRangeSchema = zod.object({ range: zod.enum(TIME_RANGES).default(DEFAULT_TIME_RANGE) })

export const periodSchema = zod.object({ period: zod.enum(PERIODS).default(DEFAULT_PERIOD) })

export interface TimePoint {
  readonly start: Date
  readonly value: number
}

export interface TimeSeries {
  readonly bucket: TimeBucket
  readonly since: Date
  readonly starts: readonly Date[]
}

const bucketStart = (bucket: TimeBucket, now: Date, offset: number): Date => {
  if (bucket === TIME_BUCKET.MONTH) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset))
  }

  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset))
}

const shiftedSeries = (range: SeriesRange, now: Date, periodsBack: number): TimeSeries => {
  const { bucket, count } = TIME_RANGE_BUCKETS[range]
  const first = 1 - count * (periodsBack + 1)

  return {
    bucket,
    since: bucketStart(bucket, now, first),
    starts: Array.from({ length: count }, (_, index) => bucketStart(bucket, now, first + index)),
  }
}

export const timeSeries = (range: SeriesRange, now: Date): TimeSeries => shiftedSeries(range, now, 0)

export const previousTimeSeries = (range: SeriesRange, now: Date): TimeSeries => shiftedSeries(range, now, 1)

export const bucketKey = (start: Date, bucket: TimeBucket): string => start.toISOString().slice(0, BUCKET_KEY_LENGTHS[bucket])

export const pointsOf = (series: TimeSeries, values: ReadonlyMap<string, number>): TimePoint[] =>
  series.starts.map((start) => ({ start, value: values.get(bucketKey(start, series.bucket)) ?? 0 }))
