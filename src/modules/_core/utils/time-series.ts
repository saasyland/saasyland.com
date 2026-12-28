import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"

import { isoDate } from "~/src/lib/time/iso-date"

const bucketStart = ({
  bucket,
  now,
  offset,
}: {
  readonly bucket: TimeSeries["bucket"]
  readonly now: Date
  readonly offset: number
}): string => {
  const year = now.getUTCFullYear()
  const month = now.getUTCMonth()
  const day = now.getUTCDate()

  return isoDate(bucket === TIME_SERIES.BUCKET.MONTH ? Date.UTC(year, month + offset) : Date.UTC(year, month, day + offset))
}

const shiftedSeries = ({
  now,
  periodsBack,
  range,
}: {
  readonly now: Date
  readonly periodsBack: number
  readonly range: TimeSeries["seriesRange"]
}): TimeSeries["series"] => {
  const { bucket, count } = TIME_SERIES.RANGE_BUCKETS[range]
  const first = 1 - count * (periodsBack + 1)

  return {
    bucket,
    since: new Date(bucketStart({ bucket, now, offset: first })),
    starts: Array.from({ length: count }, (_, index) => bucketStart({ bucket, now, offset: first + index })),
  }
}

export const timeSeries = ({ now, range }: { readonly now: Date; readonly range: TimeSeries["seriesRange"] }): TimeSeries["series"] =>
  shiftedSeries({ now, periodsBack: 0, range })

export const previousTimeSeries = ({
  now,
  range,
}: {
  readonly now: Date
  readonly range: TimeSeries["seriesRange"]
}): TimeSeries["series"] => shiftedSeries({ now, periodsBack: 1, range })

export const pointsOf = ({
  series,
  values,
}: {
  readonly series: TimeSeries["series"]
  readonly values: ReadonlyMap<string, number>
}): TimeSeries["point"][] => series.starts.map((start) => ({ start, value: values.get(start) ?? 0 }))
