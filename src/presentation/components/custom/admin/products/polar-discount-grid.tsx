import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"

import { PolarDiscountActions } from "~/src/presentation/components/custom/admin/products/polar-discount-actions"
import { POLAR_DISCOUNT_GRID_ID, usePolarDiscountColumns } from "~/src/presentation/components/custom/admin/products/polar-discount-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"
import { UnavailableNotice } from "~/src/presentation/components/custom/feedback/unavailable-notice"

export const PolarDiscountGrid = (): JSX.Element => {
  const t = useTranslations("pages.admin.discounts")
  const columns = usePolarDiscountColumns()

  const { discounts, outcome } = useSuspenseQuery(polarDiscountsQuery).data

  if (outcome === READ_OUTCOME.UNAVAILABLE) {
    return <UnavailableNotice className="p-4" description={t("unavailable.description")} title={t("unavailable.title")} />
  }

  return (
    <DataGrid
      columns={columns}
      data={discounts}
      empty={t("table.empty")}
      emptyDescription={t("table.emptyDescription")}
      id={POLAR_DISCOUNT_GRID_ID}
      label={t("title")}
      rowActions={PolarDiscountActions}
      search={t("table.search")}
    />
  )
}
