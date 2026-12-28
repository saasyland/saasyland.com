import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import type { AnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.types"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { AnalyticsCountCell } from "~/src/presentation/components/custom/admin/analytics/analytics-count-cell"

import { ANALYTICS_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/analytics"

export const PAGE_GRID_ID = "analytics-pages"

const columnHelper = createColumnHelper<Table["features"], AnalyticsEngine["trafficPage"]>()

export const usePageColumns = (): Table<AnalyticsEngine["trafficPage"]>["columnDef"][] => {
  const t = useTranslations("pages.admin.analytics.pages")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("page", {
          cell: ({ getValue }) => <span className="truncate font-mono text-spec text-foreground">{getValue()}</span>,
          header: t("page"),
          meta: { pinned: TABLE.PIN.START },
          size: ANALYTICS_COLUMN_SIZES.user,
        }),
        columnHelper.accessor("views", {
          cell: ({ getValue }) => <AnalyticsCountCell count={getValue()} />,
          header: t("views"),
          meta: { align: TABLE.ALIGN.END },
          size: ANALYTICS_COLUMN_SIZES.count,
        }),
      ]),
    [t],
  )
}
