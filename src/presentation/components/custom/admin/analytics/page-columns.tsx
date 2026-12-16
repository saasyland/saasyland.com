import { type JSX, useMemo } from "react"

import { type CellContext, type RowData, createColumnHelper } from "@tanstack/react-table"
import { useFormatter, useTranslations } from "use-intl/react"

import { DATA_GRID_ALIGN, DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import type { TrafficPage } from "~/src/lib/analytics"

import { DASHBOARD_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/analytics-pending"
import type { DataGridColumn } from "~/src/presentation/components/custom/data-grid"

export const PAGE_GRID_ID = "analytics-pages"

const PageCell = ({ getValue }: CellContext<DataGridFeatures, TrafficPage, string>): JSX.Element => (
  <span className="truncate font-mono text-spec text-foreground">{getValue()}</span>
)

export const CountCell = <TRow extends RowData>({ getValue }: CellContext<DataGridFeatures, TRow, number>): JSX.Element => {
  const format = useFormatter()

  return <span className="text-sm text-foreground tabular-nums">{format.number(getValue())}</span>
}

const columnHelper = createColumnHelper<DataGridFeatures, TrafficPage>()

export const usePageColumns = (): DataGridColumn<TrafficPage>[] => {
  const t = useTranslations("pages.admin.analytics.pages")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("page", {
          cell: PageCell,
          header: t("page"),
          meta: { pinned: DATA_GRID_PIN.START },
          size: DASHBOARD_COLUMN_SIZES.user,
        }),
        columnHelper.accessor("views", {
          cell: CountCell,
          header: t("views"),
          meta: { align: DATA_GRID_ALIGN.END },
          size: DASHBOARD_COLUMN_SIZES.count,
        }),
      ]),
    [t],
  )
}
