import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import type * as zod from "zod"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { ANALYTICS_ENGINE } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import { analyticsCredentials, queryAnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.sql"
import type { AnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.types"
import { analyticsColumn } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.utils"
import { analyticsEngineZodSchemas } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.zod"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { TIME } from "~/src/modules/_core/constants/time"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { pointsOf, timeSeries } from "~/src/modules/_core/utils/time-series"
import { timeSeriesZodSchemas } from "~/src/modules/_core/zod/time-series"

import { totalOf } from "~/src/lib/collections/total"
import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"
import { trustedRequestOrigin } from "~/src/lib/http/request-origin"

import { ROUTES } from "~/src/routes"

const weighted = (condition: string): string => `sum(if(${condition}, _sample_interval, 0))`

const eventIs = (event: AnalyticsEngine["event"]): string =>
  `(${analyticsColumn("event")} = '${event}' OR ${ANALYTICS_ENGINE.EARLIER_EVENT_INDEX} = '${event}')`

const PAGE_VIEW = eventIs(ANALYTICS_ENGINE.EVENT.PAGE_VIEW)

const VISIT = `${PAGE_VIEW} AND ${analyticsColumn("entrance")} = '${ANALYTICS_ENGINE.ENTRANCE.FIRST_PAGE}'`

const SIGN_UP_WITH_TIER = `${PAGE_VIEW} AND ${analyticsColumn("path")} = '${ROUTES.AUTH.SIGN_UP}' AND ${analyticsColumn("tier")} != ''`

const CHECKOUT = eventIs(ANALYTICS_ENGINE.EVENT.CHECKOUT_STARTED)

const scopeOf = ({ host, since }: { readonly host: string; readonly since: Date }): string =>
  `FROM ${ANALYTICS_ENGINE.DATASET} WHERE timestamp >= toDateTime(${since.getTime() / TIME.MILLISECONDS_PER_SECOND}) AND ${analyticsColumn("host")} = '${host}'`

const trafficQueries = ({ scope, series }: { readonly scope: string; readonly series: TimeSeries["series"] }) => ({
  buckets: `SELECT formatDateTime(${ANALYTICS_ENGINE.BUCKET_STARTS[series.bucket]}(timestamp), '${ANALYTICS_ENGINE.ISO_DATE_FORMAT}') AS bucket, ${weighted(PAGE_VIEW)} AS views, ${weighted(VISIT)} AS visits, ${weighted(SIGN_UP_WITH_TIER)} AS signUps, ${weighted(CHECKOUT)} AS checkouts ${scope} GROUP BY bucket`,
  countries: `SELECT ${analyticsColumn("country")} AS country, sum(_sample_interval) AS visits ${scope} AND ${VISIT} GROUP BY country ORDER BY visits DESC LIMIT ${ANALYTICS.TOP_ROWS}`,
  pages: `SELECT ${analyticsColumn("path")} AS page, sum(_sample_interval) AS views ${scope} AND ${PAGE_VIEW} GROUP BY page ORDER BY views DESC LIMIT ${ANALYTICS.TOP_ROWS}`,
  sources: `SELECT if(${analyticsColumn("utmSource")} != '', ${analyticsColumn("utmSource")}, ${analyticsColumn("referrer")}) AS source, ${analyticsColumn("utmCampaign")} AS campaign, sum(_sample_interval) AS visits ${scope} AND ${VISIT} GROUP BY source, campaign ORDER BY visits DESC LIMIT ${ANALYTICS.TOP_ROWS}`,
})

const readTraffic = async ({
  credentials,
  scope,
  series,
}: {
  readonly credentials: AnalyticsEngine["credentials"]
  readonly scope: string
  readonly series: TimeSeries["series"]
}): Promise<AnalyticsEngine["traffic"]> => {
  const queries = trafficQueries({ scope, series })
  const [buckets, countries, pages, sources] = await Promise.all([
    queryAnalyticsEngine({ credentials, query: queries.buckets, row: analyticsEngineZodSchemas.bucketRow }),
    queryAnalyticsEngine({ credentials, query: queries.countries, row: analyticsEngineZodSchemas.countryRow }),
    queryAnalyticsEngine({ credentials, query: queries.pages, row: analyticsEngineZodSchemas.pageRow }),
    queryAnalyticsEngine({ credentials, query: queries.sources, row: analyticsEngineZodSchemas.sourceRow }),
  ])

  return {
    bucket: series.bucket,
    countries,
    outcome: READ_OUTCOME.READY,
    pages,
    points: pointsOf({ series, values: new Map(buckets.map((row) => [row.bucket, row.views])) }),
    sources,
    totals: {
      checkouts: totalOf({ rows: buckets, value: ({ checkouts }) => checkouts }),
      signUps: totalOf({ rows: buckets, value: ({ signUps }) => signUps }),
      views: totalOf({ rows: buckets, value: ({ views }) => views }),
      visits: totalOf({ rows: buckets, value: ({ visits }) => visits }),
    },
  }
}

export const getTraffic = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ analytics: ["read"] })])
  .validator((input: zod.input<typeof timeSeriesZodSchemas.timeRange>) => timeSeriesZodSchemas.timeRange.parse(input))
  .handler(async ({ data }): Promise<AnalyticsEngine["traffic"]> => {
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

export const trafficQuery = (input: zod.input<typeof timeSeriesZodSchemas.timeRange> = {}) =>
  queryOptions({
    queryFn: () => getTraffic({ data: input }),
    queryKey: [...ANALYTICS_ENGINE.QUERY_KEYS.TRAFFIC, timeSeriesZodSchemas.timeRange.parse(input)],
  })
