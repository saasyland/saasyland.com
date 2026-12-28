import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"
import type { Order } from "~/src/modules/order/order.types"

import { AnalyticsCountCell } from "~/src/presentation/components/custom/admin/analytics/analytics-count-cell"
import { RetentionMonthCell } from "~/src/presentation/components/custom/admin/analytics/retention-month-cell"
import { RetentionShareCell } from "~/src/presentation/components/custom/admin/analytics/retention-share-cell"

import { ANALYTICS_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/analytics"

export const RETENTION_GRID_ID = "analytics-retention"

const columnHelper = createColumnHelper<Table["features"], Order["retentionRow"]>()

export const useRetentionColumns = (): Table<Order["retentionRow"]>["columnDef"][] => {
  const t = useTranslations("pages.admin.analytics.retention")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("month", {
          cell: ({ getValue }) => <RetentionMonthCell month={getValue()} />,
          header: t("month"),
          meta: { pinned: TABLE.PIN.START },
          size: ANALYTICS_COLUMN_SIZES.date,
        }),
        columnHelper.accessor("buyers", {
          cell: ({ getValue }) => <AnalyticsCountCell count={getValue()} />,
          header: t("buyers"),
          meta: { align: TABLE.ALIGN.END },
          size: ANALYTICS_COLUMN_SIZES.count,
        }),
        ...ANALYTICS.RETENTION_SHARES.map((share) =>
          columnHelper.accessor(share, {
            cell: ({ getValue, row }) => <RetentionShareCell buyers={row.original.buyers} share={getValue()} />,
            header: t(share),
            meta: { align: TABLE.ALIGN.END },
            size: ANALYTICS_COLUMN_SIZES.count,
          }),
        ),
      ]),
    [t],
  )
}
