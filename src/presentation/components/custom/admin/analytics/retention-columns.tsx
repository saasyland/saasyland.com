import { type JSX, useMemo } from "react"

import { type CellContext, createColumnHelper } from "@tanstack/react-table"
import { useFormatter, useTranslations } from "use-intl/react"

import { DATA_GRID_ALIGN, DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import type { Order } from "~/src/modules/order/order.types"

import { RETENTION_SHARES } from "~/src/data/admin-analytics"

import { DASHBOARD_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/analytics-pending"
import { CountCell } from "~/src/presentation/components/custom/admin/analytics/page-columns"
import type { DataGridColumn } from "~/src/presentation/components/custom/data-grid"

type RetentionRow = Order["retentionRow"]

export const RETENTION_GRID_ID = "analytics-retention"

const MonthCell = ({ getValue }: CellContext<DataGridFeatures, RetentionRow, Date>): JSX.Element => {
  const format = useFormatter()

  return <span className="text-sm text-foreground">{format.dateTime(getValue(), "calendarMonth", { month: "long", year: "numeric" })}</span>
}

const ShareCell = ({ getValue, row }: CellContext<DataGridFeatures, RetentionRow, number>): JSX.Element => {
  const format = useFormatter()
  const { buyers } = row.original

  if (buyers === 0) {
    return <span className="text-sm text-muted-foreground tabular-nums">{format.number(getValue())}</span>
  }

  return (
    <span className="text-sm text-foreground tabular-nums">
      {format.number(getValue())}{" "}
      <span className="text-muted-foreground">({format.number(getValue() / buyers, { style: "percent" })})</span>
    </span>
  )
}

const columnHelper = createColumnHelper<DataGridFeatures, RetentionRow>()

export const useRetentionColumns = (): DataGridColumn<RetentionRow>[] => {
  const t = useTranslations("pages.admin.analytics.retention")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("month", {
          cell: MonthCell,
          header: t("month"),
          meta: { pinned: DATA_GRID_PIN.START },
          size: DASHBOARD_COLUMN_SIZES.date,
        }),
        columnHelper.accessor("buyers", {
          cell: CountCell,
          header: t("buyers"),
          meta: { align: DATA_GRID_ALIGN.END },
          size: DASHBOARD_COLUMN_SIZES.count,
        }),
        ...RETENTION_SHARES.map((share) =>
          columnHelper.accessor(share, {
            cell: ShareCell,
            header: t(share),
            meta: { align: DATA_GRID_ALIGN.END },
            size: DASHBOARD_COLUMN_SIZES.count,
          }),
        ),
      ]),
    [t],
  )
}
