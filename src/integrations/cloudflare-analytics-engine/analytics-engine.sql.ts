import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import * as zod from "zod"

import {
  ANALYTICS_REQUEST_TIMEOUT_MS,
  ANALYTICS_SQL_API_ORIGIN,
} from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import { analyticsSqlPath } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.utils"

import { HTTP_METHOD } from "~/src/modules/_core/constants/api"

const credentialsSchema = zod.object({
  CLOUDFLARE_ACCOUNT_ID: zod.string().min(1),
  CLOUDFLARE_ANALYTICS_TOKEN: zod.string().min(1),
})

export type AnalyticsCredentials = zod.infer<typeof credentialsSchema>

export const analyticsCredentials = (): AnalyticsCredentials | undefined => credentialsSchema.safeParse(env).data

export const queryAnalyticsEngine = async <TRow>({
  credentials,
  query,
  row,
}: {
  readonly credentials: AnalyticsCredentials
  readonly query: string
  readonly row: zod.ZodType<TRow>
}): Promise<TRow[]> => {
  const response = await fetch(`${ANALYTICS_SQL_API_ORIGIN}${analyticsSqlPath(credentials.CLOUDFLARE_ACCOUNT_ID)}`, {
    body: `${query} FORMAT JSON`,
    headers: { Authorization: `Bearer ${credentials.CLOUDFLARE_ANALYTICS_TOKEN}` },
    method: HTTP_METHOD.POST,
    signal: AbortSignal.timeout(ANALYTICS_REQUEST_TIMEOUT_MS),
  })
  if (response.ok) {
    return zod.object({ data: zod.array(row) }).parse(await response.json()).data
  }

  throw new Error(`The Analytics Engine SQL API answered ${response.status}`)
}
