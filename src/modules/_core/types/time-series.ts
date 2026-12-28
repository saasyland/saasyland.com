import type { TIME_SERIES } from "~/src/modules/_core/constants/time-series"

export interface TimeSeries {
  bucket: (typeof TIME_SERIES.BUCKET)[keyof typeof TIME_SERIES.BUCKET]
  period: (typeof TIME_SERIES.PERIODS)[number]
  point: { readonly start: string; readonly value: number }
  range: (typeof TIME_SERIES.RANGES)[number]
  series: {
    readonly bucket: TimeSeries["bucket"]
    readonly since: Date
    readonly starts: readonly string[]
  }
  seriesRange: TimeSeries["period"] | TimeSeries["range"]
}
