import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import type * as zod from "zod"

import { ANALYTICS_ENGINE } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import type { AnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.types"
import { analyticsSqlPath } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.utils"
import { analyticsEngineZodSchemas } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.zod"

import { HTTP } from "~/src/modules/_core/constants/http"

export const analyticsCredentials = (): AnalyticsEngine["credentials"] | undefined =>
  analyticsEngineZodSchemas.credentials.safeParse(env).data

export const queryAnalyticsEngine = async <TRow>({
  credentials,
  query,
  row,
}: {
  readonly credentials: AnalyticsEngine["credentials"]
  readonly query: string
  readonly row: zod.ZodType<TRow>
}): Promise<TRow[]> => {
  const response = await fetch(`${ANALYTICS_ENGINE.SQL_API_ORIGIN}${analyticsSqlPath(credentials.CLOUDFLARE_ACCOUNT_ID)}`, {
    body: `${query} FORMAT JSON`,
    headers: { Authorization: `Bearer ${credentials.CLOUDFLARE_ANALYTICS_TOKEN}` },
    method: HTTP.METHOD.POST,
    signal: AbortSignal.timeout(ANALYTICS_ENGINE.REQUEST_TIMEOUT_MS),
  })
  if (response.ok) {
    return analyticsEngineZodSchemas.answer(row).parse(await response.json()).data
  }

  throw new Error(`The Analytics Engine SQL API answered ${response.status}`)
}
