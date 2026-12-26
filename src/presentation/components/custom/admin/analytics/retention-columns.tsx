import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_ALIGN, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import type { Order } from "~/src/modules/order/order.types"

import { RETENTION_SHARES } from "~/src/data/admin-analytics"

import { AnalyticsCountCell } from "~/src/presentation/components/custom/admin/analytics/analytics-count-cell"
import { RetentionMonthCell } from "~/src/presentation/components/custom/admin/analytics/retention-month-cell"
import { RetentionShareCell } from "~/src/presentation/components/custom/admin/analytics/retention-share-cell"

import { ANALYTICS_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/analytics"

type RetentionRow = Order["retentionRow"]

export const RETENTION_GRID_ID = "analytics-retention"

const columnHelper = createColumnHelper<DataGridFeatures, RetentionRow>()

export const useRetentionColumns = (): DataGridColumn<RetentionRow>[] => {
  const t = useTranslations("pages.admin.analytics.retention")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("month", {
          cell: ({ getValue }) => <RetentionMonthCell month={getValue()} />,
          header: t("month"),
          meta: { pinned: DATA_GRID_PIN.START },
          size: ANALYTICS_COLUMN_SIZES.date,
        }),
        columnHelper.accessor("buyers", {
          cell: ({ getValue }) => <AnalyticsCountCell count={getValue()} />,
          header: t("buyers"),
          meta: { align: DATA_GRID_ALIGN.END },
          size: ANALYTICS_COLUMN_SIZES.count,
        }),
        ...RETENTION_SHARES.map((share) =>
          columnHelper.accessor(share, {
            cell: ({ getValue, row }) => <RetentionShareCell buyers={row.original.buyers} share={getValue()} />,
            header: t(share),
            meta: { align: DATA_GRID_ALIGN.END },
            size: ANALYTICS_COLUMN_SIZES.count,
          }),
        ),
      ]),
    [t],
  )
}
