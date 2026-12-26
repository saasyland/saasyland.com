import { env } from "cloudflare:workers"

import { ANALYTICS_DATASET, ANALYTICS_SQL_API_ORIGIN } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import { analyticsSqlPath } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.utils"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { BUCKET_SQL_FORMATS, TIME_BUCKET } from "~/src/modules/_core/constants/time-series"
import { bucketKey } from "~/src/modules/_core/utils/time-series"

import { refuse } from "~/src/lib/testing/mocks/provider-response"
import type { ProviderDouble } from "~/src/lib/testing/mocks/providers"

import { TEST_TRAFFIC } from "~/e2e/data/analytics"

const FORMAT_JSON = " FORMAT JSON"

const isOutage = { current: false }

export const failAnalyticsEngine = (): void => {
  isOutage.current = true
}

const bucketRows = (query: string) => {
  const bucket = query.includes(`'${BUCKET_SQL_FORMATS[TIME_BUCKET.MONTH]}'`) ? TIME_BUCKET.MONTH : TIME_BUCKET.DAY

  return [{ bucket: bucketKey({ bucket, start: new Date() }), ...TEST_TRAFFIC.totals }]
}

const GROUPINGS: readonly { readonly pattern: RegExp; readonly rows: (query: string) => readonly object[] }[] = [
  { pattern: /GROUP BY bucket$/u, rows: bucketRows },
  { pattern: /GROUP BY country ORDER BY visits DESC LIMIT \d+$/u, rows: () => TEST_TRAFFIC.countries },
  { pattern: /GROUP BY page ORDER BY views DESC LIMIT \d+$/u, rows: () => TEST_TRAFFIC.pages },
  { pattern: /GROUP BY source, campaign ORDER BY visits DESC LIMIT \d+$/u, rows: () => TEST_TRAFFIC.sources },
]

const refuseQuery = ({ reason, status }: { readonly reason: string; readonly status: number }): Response =>
  refuse({ body: { errors: [{ message: reason }] }, reason, status })

export const analyticsEngineApi = {
  origin: ANALYTICS_SQL_API_ORIGIN,

  reset: () => {
    isOutage.current = false
  },

  respond: async (request: Request) => {
    if (request.method !== HTTP_METHOD.POST || new URL(request.url).pathname !== analyticsSqlPath(env.CLOUDFLARE_ACCOUNT_ID)) {
      return refuseQuery({ reason: `The test double does not serve ${request.method} ${request.url}`, status: HTTP_STATUS.NOT_FOUND })
    }

    if (request.headers.get("Authorization") !== `Bearer ${env.CLOUDFLARE_ANALYTICS_TOKEN}`) {
      return refuseQuery({ reason: "The API token is missing or invalid", status: HTTP_STATUS.UNAUTHORIZED })
    }

    if (isOutage.current) {
      return new Response("Service unavailable", { status: HTTP_STATUS.SERVICE_UNAVAILABLE })
    }

    const body = await request.text()
    const query = body.slice(0, -FORMAT_JSON.length)

    const grouping = GROUPINGS.find(({ pattern }) => pattern.test(query))
    if (body.endsWith(FORMAT_JSON) && query.includes(`FROM ${ANALYTICS_DATASET} WHERE`) && grouping) {
      const rows = grouping.rows(query)

      return Response.json({ data: rows, meta: [], rows: rows.length })
    }

    return refuseQuery({ reason: `The test double does not answer ${body}`, status: HTTP_STATUS.BAD_REQUEST })
  },
}

export const ANALYTICS_ENGINE_PROVIDER_DOUBLES = [analyticsEngineApi] as const satisfies readonly ProviderDouble[]
