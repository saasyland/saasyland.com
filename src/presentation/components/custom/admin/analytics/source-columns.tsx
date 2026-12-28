import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import type { AnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.types"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { AnalyticsCountCell } from "~/src/presentation/components/custom/admin/analytics/analytics-count-cell"
import { TrafficSourceCell } from "~/src/presentation/components/custom/admin/analytics/traffic-source-cell"

import { ANALYTICS_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/analytics"

export const SOURCE_GRID_ID = "analytics-sources"

const columnHelper = createColumnHelper<Table["features"], AnalyticsEngine["trafficSource"]>()

export const useSourceColumns = (): Table<AnalyticsEngine["trafficSource"]>["columnDef"][] => {
  const t = useTranslations("pages.admin.analytics.sources")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("source", {
          cell: ({ getValue }) => <TrafficSourceCell fallback={t("direct")} value={getValue()} />,
          header: t("source"),
          meta: { pinned: TABLE.PIN.START },
          size: ANALYTICS_COLUMN_SIZES.name,
        }),
        columnHelper.accessor("campaign", {
          cell: ({ getValue }) => <TrafficSourceCell fallback={t("noCampaign")} value={getValue()} />,
          header: t("campaign"),
          size: ANALYTICS_COLUMN_SIZES.name,
        }),
        columnHelper.accessor("visits", {
          cell: ({ getValue }) => <AnalyticsCountCell count={getValue()} />,
          header: t("visits"),
          meta: { align: TABLE.ALIGN.END },
          size: ANALYTICS_COLUMN_SIZES.count,
        }),
      ]),
    [t],
  )
}
