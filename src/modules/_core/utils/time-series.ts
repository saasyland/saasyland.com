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

const bucketStart = ({ bucket, now, offset }: { readonly bucket: TimeBucket; readonly now: Date; readonly offset: number }): Date => {
  if (bucket === TIME_BUCKET.MONTH) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset))
  }

  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset))
}

const shiftedSeries = ({
  now,
  periodsBack,
  range,
}: {
  readonly now: Date
  readonly periodsBack: number
  readonly range: SeriesRange
}): TimeSeries => {
  const { bucket, count } = TIME_RANGE_BUCKETS[range]
  const first = 1 - count * (periodsBack + 1)

  return {
    bucket,
    since: bucketStart({ bucket, now, offset: first }),
    starts: Array.from({ length: count }, (_, index) => bucketStart({ bucket, now, offset: first + index })),
  }
}

export const timeSeries = ({ now, range }: { readonly now: Date; readonly range: SeriesRange }): TimeSeries =>
  shiftedSeries({ now, periodsBack: 0, range })

export const previousTimeSeries = ({ now, range }: { readonly now: Date; readonly range: SeriesRange }): TimeSeries =>
  shiftedSeries({ now, periodsBack: 1, range })

export const bucketKey = ({ bucket, start }: { readonly bucket: TimeBucket; readonly start: Date }): string =>
  start.toISOString().slice(0, BUCKET_KEY_LENGTHS[bucket])

export const pointsOf = ({ series, values }: { readonly series: TimeSeries; readonly values: ReadonlyMap<string, number> }): TimePoint[] =>
  series.starts.map((start) => ({ start, value: values.get(bucketKey({ bucket: series.bucket, start })) ?? 0 }))
