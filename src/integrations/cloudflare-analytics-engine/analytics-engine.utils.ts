import { ANALYTICS_ENGINE } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import type { AnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.types"

export const analyticsSqlPath = (accountId: string): string => `/client/v4/accounts/${accountId}/analytics_engine/sql`

export const analyticsColumn = (column: AnalyticsEngine["column"]): string => `blob${ANALYTICS_ENGINE.COLUMNS.indexOf(column) + 1}`
