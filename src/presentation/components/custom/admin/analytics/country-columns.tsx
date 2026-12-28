import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import type { AnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.types"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { AnalyticsCountCell } from "~/src/presentation/components/custom/admin/analytics/analytics-count-cell"
import { DataGridCountryCell } from "~/src/presentation/components/custom/data-grid/data-grid-country-cell"

import { ANALYTICS_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/analytics"

export const COUNTRY_GRID_ID = "analytics-countries"

const columnHelper = createColumnHelper<Table["features"], AnalyticsEngine["trafficCountry"]>()

export const useCountryColumns = (): Table<AnalyticsEngine["trafficCountry"]>["columnDef"][] => {
  const t = useTranslations("pages.admin.analytics.countries")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("country", {
          cell: ({ getValue }) => <DataGridCountryCell country={getValue()} fallback={t("unknown")} />,
          header: t("country"),
          meta: { pinned: TABLE.PIN.START },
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
