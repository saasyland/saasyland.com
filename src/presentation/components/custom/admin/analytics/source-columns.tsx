import { type JSX, useMemo } from "react"

import { type CellContext, createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_ALIGN, DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import type { TrafficSource } from "~/src/lib/analytics"

import { DASHBOARD_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/analytics-pending"
import { CountCell } from "~/src/presentation/components/custom/admin/analytics/page-columns"
import type { DataGridColumn } from "~/src/presentation/components/custom/data-grid"

export const SOURCE_GRID_ID = "analytics-sources"

const SourceCell = ({ getValue }: CellContext<DataGridFeatures, TrafficSource, string>): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.sources")
  const source = getValue()

  if (source === "") {
    return <span className="text-sm text-muted-foreground">{t("direct")}</span>
  }

  return <span className="truncate text-sm text-foreground">{source}</span>
}

const CampaignCell = ({ getValue }: CellContext<DataGridFeatures, TrafficSource, string>): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.sources")
  const campaign = getValue()

  if (campaign === "") {
    return <span className="text-sm text-muted-foreground">{t("noCampaign")}</span>
  }

  return <span className="truncate text-sm text-foreground">{campaign}</span>
}

const columnHelper = createColumnHelper<DataGridFeatures, TrafficSource>()

export const useSourceColumns = (): DataGridColumn<TrafficSource>[] => {
  const t = useTranslations("pages.admin.analytics.sources")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("source", {
          cell: SourceCell,
          header: t("source"),
          meta: { pinned: DATA_GRID_PIN.START },
          size: DASHBOARD_COLUMN_SIZES.name,
        }),
        columnHelper.accessor("campaign", { cell: CampaignCell, header: t("campaign"), size: DASHBOARD_COLUMN_SIZES.name }),
        columnHelper.accessor("visits", {
          cell: CountCell,
          header: t("visits"),
          meta: { align: DATA_GRID_ALIGN.END },
          size: DASHBOARD_COLUMN_SIZES.count,
        }),
      ]),
    [t],
  )
}
