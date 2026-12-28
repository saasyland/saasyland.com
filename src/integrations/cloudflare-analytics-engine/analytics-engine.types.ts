import type * as zod from "zod"

import type { ANALYTICS_ENGINE } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import type { analyticsEngineZodSchemas } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.zod"

import type { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"

export interface AnalyticsEngine {
  column: (typeof ANALYTICS_ENGINE.COLUMNS)[number]
  credentials: zod.infer<typeof analyticsEngineZodSchemas.credentials>
  event: (typeof ANALYTICS_ENGINE.EVENT)[keyof typeof ANALYTICS_ENGINE.EVENT]
  fields: Readonly<Record<Exclude<AnalyticsEngine["column"], "event">, string>>
  traffic:
    | { readonly outcome: typeof READ_OUTCOME.UNAVAILABLE | typeof READ_OUTCOME.UNCONFIGURED }
    | {
        readonly bucket: TimeSeries["bucket"]
        readonly countries: readonly AnalyticsEngine["trafficCountry"][]
        readonly outcome: typeof READ_OUTCOME.READY
        readonly pages: readonly AnalyticsEngine["trafficPage"][]
        readonly points: readonly TimeSeries["point"][]
        readonly sources: readonly AnalyticsEngine["trafficSource"][]
        readonly totals: { readonly checkouts: number; readonly signUps: number; readonly views: number; readonly visits: number }
      }
  trafficCountry: zod.infer<typeof analyticsEngineZodSchemas.countryRow>
  trafficPage: zod.infer<typeof analyticsEngineZodSchemas.pageRow>
  trafficSource: zod.infer<typeof analyticsEngineZodSchemas.sourceRow>
}
