import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"

import { POLAR_READ } from "~/src/modules/order/order.constants"

import {
  POLAR_DISCOUNT_GRID_ID,
  PolarDiscountActions,
  usePolarDiscountColumns,
} from "~/src/presentation/components/custom/admin/products/polar-discount-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"

const PolarDiscountsUnavailable = (): JSX.Element => {
  const t = useTranslations("pages.admin.discounts.unavailable")

  return (
    <output className="block rounded-lg border border-amber-500/25 bg-amber-500/10 p-4 text-sm">
      <span className="block font-medium text-foreground">{t("title")}</span>
      <span className="mt-1 block text-muted-foreground">{t("description")}</span>
    </output>
  )
}

export const PolarDiscountGrid = (): JSX.Element => {
  const t = useTranslations("pages.admin.discounts")
  const columns = usePolarDiscountColumns()
  const { discounts, read } = useSuspenseQuery(polarDiscountsQuery).data

  if (read === POLAR_READ.UNAVAILABLE) {
    return <PolarDiscountsUnavailable />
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
