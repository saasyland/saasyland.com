import { type JSX, useMemo } from "react"

import { type CellContext, createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_ALIGN, DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import { COUNTRY_CODES } from "~/src/modules/_core/constants/country"

import type { TrafficCountry } from "~/src/lib/analytics"

import { DASHBOARD_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/analytics-pending"
import { CountCell } from "~/src/presentation/components/custom/admin/analytics/page-columns"
import type { DataGridColumn } from "~/src/presentation/components/custom/data-grid"

export const COUNTRY_GRID_ID = "analytics-countries"

const CountryCell = ({ getValue }: CellContext<DataGridFeatures, TrafficCountry, string>): JSX.Element => {
  const t = useTranslations()
  const country = COUNTRY_CODES.find((code) => code === getValue())

  if (country === undefined) {
    return <span className="text-sm text-muted-foreground">{t("pages.admin.analytics.countries.unknown")}</span>
  }

  return <span className="text-sm text-foreground">{t(`countries.${country}`)}</span>
}

const columnHelper = createColumnHelper<DataGridFeatures, TrafficCountry>()

export const useCountryColumns = (): DataGridColumn<TrafficCountry>[] => {
  const t = useTranslations("pages.admin.analytics.countries")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("country", {
          cell: CountryCell,
          header: t("country"),
          meta: { pinned: DATA_GRID_PIN.START },
          size: DASHBOARD_COLUMN_SIZES.name,
        }),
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
