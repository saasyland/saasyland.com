import { ANALYTICS_FIELDS, type AnalyticsField } from "~/src/integrations/cloudflare/analytics-engine.constants"

export const analyticsSqlPath = (accountId: string): string => `/client/v4/accounts/${accountId}/analytics_engine/sql`

export const analyticsColumn = (field: AnalyticsField): string => `blob${String(ANALYTICS_FIELDS.indexOf(field) + 1)}`
