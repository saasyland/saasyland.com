import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"

import { POLAR_READ } from "~/src/modules/order/order.constants"

import { PolarDiscountActions } from "~/src/presentation/components/custom/admin/products/polar-discount-actions"
import { POLAR_DISCOUNT_GRID_ID, usePolarDiscountColumns } from "~/src/presentation/components/custom/admin/products/polar-discount-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"
import { UnavailableNotice } from "~/src/presentation/components/custom/unavailable-notice"

export const PolarDiscountGrid = (): JSX.Element => {
  const t = useTranslations("pages.admin.discounts")
  const columns = usePolarDiscountColumns()

  const { discounts, read } = useSuspenseQuery(polarDiscountsQuery).data

  if (read === POLAR_READ.UNAVAILABLE) {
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
