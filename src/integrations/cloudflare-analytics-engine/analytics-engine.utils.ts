import { ANALYTICS_COLUMNS, type AnalyticsColumn } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"

export const analyticsSqlPath = (accountId: string): string => `/client/v4/accounts/${accountId}/analytics_engine/sql`

export const analyticsColumn = (column: AnalyticsColumn): string => `blob${ANALYTICS_COLUMNS.indexOf(column) + 1}`
