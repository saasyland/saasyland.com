import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import type { TrafficCountry } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"
import { DATA_GRID_ALIGN, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import { AnalyticsCountCell } from "~/src/presentation/components/custom/admin/analytics/analytics-count-cell"
import { DataGridCountryCell } from "~/src/presentation/components/custom/data-grid/data-grid-country-cell"

import { ANALYTICS_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/analytics"

export const COUNTRY_GRID_ID = "analytics-countries"

const columnHelper = createColumnHelper<DataGridFeatures, TrafficCountry>()

export const useCountryColumns = (): DataGridColumn<TrafficCountry>[] => {
  const t = useTranslations("pages.admin.analytics.countries")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("country", {
          cell: ({ getValue }) => <DataGridCountryCell country={getValue()} fallback={t("unknown")} />,
          header: t("country"),
          meta: { pinned: DATA_GRID_PIN.START },
          size: ANALYTICS_COLUMN_SIZES.name,
        }),
        columnHelper.accessor("visits", {
          cell: ({ getValue }) => <AnalyticsCountCell count={getValue()} />,
          header: t("visits"),
          meta: { align: DATA_GRID_ALIGN.END },
          size: ANALYTICS_COLUMN_SIZES.count,
        }),
      ]),
    [t],
  )
}
