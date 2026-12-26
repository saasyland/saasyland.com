import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import type { TrafficPage } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"
import { DATA_GRID_ALIGN, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import { AnalyticsCountCell } from "~/src/presentation/components/custom/admin/analytics/analytics-count-cell"

import { ANALYTICS_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/analytics"

export const PAGE_GRID_ID = "analytics-pages"

const columnHelper = createColumnHelper<DataGridFeatures, TrafficPage>()

export const usePageColumns = (): DataGridColumn<TrafficPage>[] => {
  const t = useTranslations("pages.admin.analytics.pages")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("page", {
          cell: ({ getValue }) => <span className="truncate font-mono text-spec text-foreground">{getValue()}</span>,
          header: t("page"),
          meta: { pinned: DATA_GRID_PIN.START },
          size: ANALYTICS_COLUMN_SIZES.user,
        }),
        columnHelper.accessor("views", {
          cell: ({ getValue }) => <AnalyticsCountCell count={getValue()} />,
          header: t("views"),
          meta: { align: DATA_GRID_ALIGN.END },
          size: ANALYTICS_COLUMN_SIZES.count,
        }),
      ]),
    [t],
  )
}
