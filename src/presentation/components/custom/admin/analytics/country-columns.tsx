import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_ALIGN, DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import type { TrafficCountry } from "~/src/lib/analytics"

import { ANALYTICS_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/analytics/analytics-column-sizes"
import { AnalyticsCountCell } from "~/src/presentation/components/custom/admin/analytics/analytics-count-cell"
import { DataGridCountryCell } from "~/src/presentation/components/custom/data-grid/data-grid-country-cell"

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
