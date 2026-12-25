import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import * as zod from "zod"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import {
  ANALYTICS_DATASET,
  ANALYTICS_ENTRANCE,
  ANALYTICS_EVENT,
  type AnalyticsEvent,
} from "~/src/integrations/cloudflare/analytics-engine.constants"
import { type AnalyticsCredentials, analyticsCredentials, queryAnalyticsEngine } from "~/src/integrations/cloudflare/analytics-engine.sql"
import { analyticsColumn } from "~/src/integrations/cloudflare/analytics-engine.utils"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { BUCKET_SQL_FORMATS, type TimeBucket } from "~/src/modules/_core/constants/time-series"
import { type TimePoint, type TimeSeries, pointsOf, timeRangeSchema, timeSeries } from "~/src/modules/_core/utils/time-series"

import { ANALYTICS_TOP_ROWS } from "~/src/data/admin-analytics"

import { logger } from "~/src/lib/logger"
import { trustedRequestOrigin } from "~/src/lib/request-origin"
import { attemptAsync } from "~/src/lib/result"

import { ROUTES } from "~/src/routes"

const ANALYTICS_QUERY_KEYS = {
  ALL: ["analytics"],
  TRAFFIC: ["analytics", "traffic"],
} as const

const count = zod.coerce.number()

const bucketRow = zod.object({ bucket: zod.string(), checkouts: count, signUps: count, views: count, visits: count })
const pageRow = zod.object({ page: zod.string(), views: count }).transform((row) => ({ ...row, id: row.page }))
const sourceRow = zod
  .object({ campaign: zod.string(), source: zod.string(), visits: count })
  .transform((row) => ({ ...row, id: `${row.source} ${row.campaign}` }))
const countryRow = zod.object({ country: zod.string(), visits: count }).transform((row) => ({ ...row, id: row.country }))

interface TrafficTotals {
  readonly checkouts: number
  readonly signUps: number
  readonly views: number
  readonly visits: number
}

interface TrafficReport {
  readonly bucket: TimeBucket
  readonly countries: readonly zod.infer<typeof countryRow>[]
  readonly pages: readonly zod.infer<typeof pageRow>[]
  readonly points: readonly TimePoint[]
  readonly sources: readonly zod.infer<typeof sourceRow>[]
  readonly outcome: typeof READ_OUTCOME.READY
  readonly totals: TrafficTotals
}

export type TrafficPage = TrafficReport["pages"][number]

export type TrafficSource = TrafficReport["sources"][number]

export type TrafficCountry = TrafficReport["countries"][number]

export type Traffic = TrafficReport | { readonly outcome: typeof READ_OUTCOME.UNAVAILABLE | typeof READ_OUTCOME.UNCONFIGURED }

const weighted = (condition: string): string => `sum(if(${condition}, _sample_interval, 0))`

const EARLIER_EVENT_INDEX = "index1"

const eventIs = (event: AnalyticsEvent): string => `(${analyticsColumn("event")} = '${event}' OR ${EARLIER_EVENT_INDEX} = '${event}')`

const PAGE_VIEW = eventIs(ANALYTICS_EVENT.PAGE_VIEW)

const VISIT = `${PAGE_VIEW} AND ${analyticsColumn("entrance")} = '${ANALYTICS_ENTRANCE.FIRST_PAGE}'`

const SIGN_UP_WITH_TIER = `${PAGE_VIEW} AND ${analyticsColumn("path")} = '${ROUTES.AUTH.SIGN_UP}' AND ${analyticsColumn("tier")} != ''`

const CHECKOUT = eventIs(ANALYTICS_EVENT.CHECKOUT_STARTED)

const scopeOf = ({ host, since }: { readonly host: string; readonly since: Date }): string =>
  `FROM ${ANALYTICS_DATASET} WHERE timestamp >= toDateTime(${String(since.getTime() / MILLISECONDS_PER_SECOND)}) AND ${analyticsColumn("host")} = '${host}'`

const trafficQueries = ({ scope, series }: { readonly scope: string; readonly series: TimeSeries }) => ({
  buckets: `SELECT formatDateTime(timestamp, '${BUCKET_SQL_FORMATS[series.bucket]}') AS bucket, ${weighted(PAGE_VIEW)} AS views, ${weighted(VISIT)} AS visits, ${weighted(SIGN_UP_WITH_TIER)} AS signUps, ${weighted(CHECKOUT)} AS checkouts ${scope} GROUP BY bucket`,
  countries: `SELECT ${analyticsColumn("country")} AS country, sum(_sample_interval) AS visits ${scope} AND ${VISIT} GROUP BY country ORDER BY visits DESC LIMIT ${String(ANALYTICS_TOP_ROWS)}`,
  pages: `SELECT ${analyticsColumn("path")} AS page, sum(_sample_interval) AS views ${scope} AND ${PAGE_VIEW} GROUP BY page ORDER BY views DESC LIMIT ${String(ANALYTICS_TOP_ROWS)}`,
  sources: `SELECT if(${analyticsColumn("utmSource")} != '', ${analyticsColumn("utmSource")}, ${analyticsColumn("referrer")}) AS source, ${analyticsColumn("utmCampaign")} AS campaign, sum(_sample_interval) AS visits ${scope} AND ${VISIT} GROUP BY source, campaign ORDER BY visits DESC LIMIT ${String(ANALYTICS_TOP_ROWS)}`,
})

const totalOf = ({ key, rows }: { readonly key: keyof TrafficTotals; readonly rows: readonly zod.infer<typeof bucketRow>[] }): number =>
  rows.reduce((total, row) => total + row[key], 0)

const readTraffic = async ({
  credentials,
  scope,
  series,
}: {
  readonly credentials: AnalyticsCredentials
  readonly scope: string
  readonly series: TimeSeries
}): Promise<Traffic> => {
  const queries = trafficQueries({ scope, series })
  const [buckets, countries, pages, sources] = await Promise.all([
    queryAnalyticsEngine({ credentials, query: queries.buckets, row: bucketRow }),
    queryAnalyticsEngine({ credentials, query: queries.countries, row: countryRow }),
    queryAnalyticsEngine({ credentials, query: queries.pages, row: pageRow }),
    queryAnalyticsEngine({ credentials, query: queries.sources, row: sourceRow }),
  ])

  return {
    bucket: series.bucket,
    countries,
    outcome: READ_OUTCOME.READY,
    pages,
    points: pointsOf({ series, values: new Map(buckets.map((row) => [row.bucket, row.views])) }),
    sources,
    totals: {
      checkouts: totalOf({ key: "checkouts", rows: buckets }),
      signUps: totalOf({ key: "signUps", rows: buckets }),
      views: totalOf({ key: "views", rows: buckets }),
      visits: totalOf({ key: "visits", rows: buckets }),
    },
  }
}

export const getTraffic = createServerFn({ method: "GET" })
  .middleware([authorized({ analytics: ["read"] })])
  .validator((input: zod.input<typeof timeRangeSchema>) => timeRangeSchema.parse(input))
  .handler(async ({ data }): Promise<Traffic> => {
    const credentials = analyticsCredentials()
    if (!credentials) {
      return { outcome: READ_OUTCOME.UNCONFIGURED }
    }

    const series = timeSeries({ now: new Date(), range: data.range })
    const { host } = new URL(trustedRequestOrigin())

    const traffic = await attemptAsync(() => readTraffic({ credentials, scope: scopeOf({ host, since: series.since }), series }))
    if (traffic.ok) {
      return traffic.value
    }

    logger.error({ error: traffic.error, event: LOG_EVENT.ANALYTICS.QUERY })

    return { outcome: READ_OUTCOME.UNAVAILABLE }
  })

export const trafficQuery = (input: zod.input<typeof timeRangeSchema> = {}) =>
  queryOptions({
    queryFn: () => getTraffic({ data: input }),
    queryKey: [...ANALYTICS_QUERY_KEYS.TRAFFIC, timeRangeSchema.parse(input)],
  })
