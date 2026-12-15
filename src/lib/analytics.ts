import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import * as zod from "zod"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import {
  ANALYTICS_DATASET,
  ANALYTICS_ENTRANCE,
  ANALYTICS_EVENT,
  analyticsColumn,
} from "~/src/integrations/cloudflare/analytics-engine.constants"
import { type AnalyticsCredentials, analyticsCredentials, queryAnalyticsEngine } from "~/src/integrations/cloudflare/analytics-engine.sql"

import {
  BUCKET_SQL_FORMATS,
  type TimeBucket,
  type TimePoint,
  type TimeSeries,
  pointsOf,
  timeRangeSchema,
  timeSeries,
} from "~/src/modules/_core/utils/time-series"

import { ANALYTICS_TOP_ROWS } from "~/src/data/admin-analytics"

import { MILLISECONDS_PER_SECOND } from "~/src/lib/duration"
import { describeError, logError } from "~/src/lib/log"
import { trustedRequestOrigin } from "~/src/lib/request-origin"

import { ROUTES } from "~/src/routes"

export const ANALYTICS_STATUS = {
  READY: "ready",
  UNAVAILABLE: "unavailable",
  UNCONFIGURED: "unconfigured",
} as const

export const ANALYTICS_QUERY_KEYS = {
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
  readonly status: typeof ANALYTICS_STATUS.READY
  readonly totals: TrafficTotals
}

export type TrafficPage = TrafficReport["pages"][number]

export type TrafficSource = TrafficReport["sources"][number]

export type TrafficCountry = TrafficReport["countries"][number]

export type Traffic = TrafficReport | { readonly status: typeof ANALYTICS_STATUS.UNAVAILABLE | typeof ANALYTICS_STATUS.UNCONFIGURED }

const weighted = (condition: string): string => `sum(if(${condition}, _sample_interval, 0))`

const PAGE_VIEW = `index1 = '${ANALYTICS_EVENT.PAGE_VIEW}'`

const VISIT = `${PAGE_VIEW} AND ${analyticsColumn("entrance")} = '${ANALYTICS_ENTRANCE.FIRST_PAGE}'`

const SIGN_UP_WITH_TIER = `${PAGE_VIEW} AND ${analyticsColumn("path")} = '${ROUTES.AUTH.SIGN_UP}' AND ${analyticsColumn("tier")} != ''`

const CHECKOUT = `index1 = '${ANALYTICS_EVENT.CHECKOUT_STARTED}'`

const scopeOf = (host: string, since: Date): string =>
  `FROM ${ANALYTICS_DATASET} WHERE timestamp >= toDateTime(${String(since.getTime() / MILLISECONDS_PER_SECOND)}) AND ${analyticsColumn("host")} = '${host}'`

const trafficQueries = (series: TimeSeries, scope: string) => ({
  buckets: `SELECT formatDateTime(timestamp, '${BUCKET_SQL_FORMATS[series.bucket]}') AS bucket, ${weighted(PAGE_VIEW)} AS views, ${weighted(VISIT)} AS visits, ${weighted(SIGN_UP_WITH_TIER)} AS signUps, ${weighted(CHECKOUT)} AS checkouts ${scope} GROUP BY bucket`,
  countries: `SELECT ${analyticsColumn("country")} AS country, sum(_sample_interval) AS visits ${scope} AND ${VISIT} GROUP BY country ORDER BY visits DESC LIMIT ${String(ANALYTICS_TOP_ROWS)}`,
  pages: `SELECT ${analyticsColumn("path")} AS page, sum(_sample_interval) AS views ${scope} AND ${PAGE_VIEW} GROUP BY page ORDER BY views DESC LIMIT ${String(ANALYTICS_TOP_ROWS)}`,
  sources: `SELECT if(${analyticsColumn("utmSource")} != '', ${analyticsColumn("utmSource")}, ${analyticsColumn("referrer")}) AS source, ${analyticsColumn("utmCampaign")} AS campaign, sum(_sample_interval) AS visits ${scope} AND ${VISIT} GROUP BY source, campaign ORDER BY visits DESC LIMIT ${String(ANALYTICS_TOP_ROWS)}`,
})

const totalOf = (rows: readonly zod.infer<typeof bucketRow>[], key: keyof TrafficTotals): number =>
  rows.reduce((total, row) => total + row[key], 0)

const readTraffic = async (credentials: AnalyticsCredentials, series: TimeSeries, scope: string): Promise<Traffic> => {
  const queries = trafficQueries(series, scope)
  const [buckets, countries, pages, sources] = await Promise.all([
    queryAnalyticsEngine(credentials, queries.buckets, bucketRow),
    queryAnalyticsEngine(credentials, queries.countries, countryRow),
    queryAnalyticsEngine(credentials, queries.pages, pageRow),
    queryAnalyticsEngine(credentials, queries.sources, sourceRow),
  ])

  return {
    bucket: series.bucket,
    countries,
    pages,
    points: pointsOf(series, new Map(buckets.map((row) => [row.bucket, row.views]))),
    sources,
    status: ANALYTICS_STATUS.READY,
    totals: {
      checkouts: totalOf(buckets, "checkouts"),
      signUps: totalOf(buckets, "signUps"),
      views: totalOf(buckets, "views"),
      visits: totalOf(buckets, "visits"),
    },
  }
}

export const getTraffic = createServerFn({ method: "GET" })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: zod.input<typeof timeRangeSchema>) => timeRangeSchema.parse(input))
  .handler(({ data }): Promise<Traffic> => {
    const credentials = analyticsCredentials()
    if (credentials === undefined) {
      return Promise.resolve({ status: ANALYTICS_STATUS.UNCONFIGURED })
    }

    const series = timeSeries(data.range, new Date())
    const { host } = new URL(trustedRequestOrigin(getRequest()))

    return readTraffic(credentials, series, scopeOf(host, series.since)).catch((error: unknown) => {
      logError({ error: describeError(error), message: "the Analytics Engine query failed" })
      return { status: ANALYTICS_STATUS.UNAVAILABLE }
    })
  })

export const trafficQuery = (input: zod.input<typeof timeRangeSchema> = {}) =>
  queryOptions({
    queryFn: () => getTraffic({ data: input }),
    queryKey: [...ANALYTICS_QUERY_KEYS.TRAFFIC, timeRangeSchema.parse(input)],
  })
