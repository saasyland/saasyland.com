import { type JSX, useMemo } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { polarProductsQuery } from "~/src/integrations/polar/polar.products"

import { POLAR_READ } from "~/src/modules/order/order.constants"
import { productSalesQuery } from "~/src/modules/order/use-cases/get-product-sales"

import { PolarProductActions } from "~/src/presentation/components/custom/admin/products/polar-product-actions"
import {
  POLAR_PRODUCT_GRID_ID,
  type PolarProductRow,
  usePolarProductColumns,
} from "~/src/presentation/components/custom/admin/products/polar-product-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"
import { UnavailableNotice } from "~/src/presentation/components/custom/unavailable-notice"

export const PolarProductGrid = (): JSX.Element => {
  const t = useTranslations("pages.admin.products")
  const columns = usePolarProductColumns()

  const catalogue = useSuspenseQuery(polarProductsQuery).data
  const salesReport = useSuspenseQuery(productSalesQuery).data

  const rows = useMemo((): PolarProductRow[] => {
    const salesOf = new Map(salesReport.products.map((entry) => [entry.productId, entry]))

    return catalogue.products.map((product) => ({
      ...product,
      revenue: salesOf.get(product.id)?.revenue ?? [],
      sales: salesOf.get(product.id)?.sales ?? 0,
    }))
  }, [catalogue, salesReport.products])

  if (catalogue.read === POLAR_READ.UNAVAILABLE) {
    return <UnavailableNotice className="p-4" description={t("unavailable.description")} title={t("unavailable.title")} />
  }

  return (
    <DataGrid
      columns={columns}
      data={rows}
      empty={t("table.empty")}
      emptyDescription={t("table.emptyDescription")}
      id={POLAR_PRODUCT_GRID_ID}
      label={t("title")}
      rowActions={PolarProductActions}
      search={t("table.search")}
      selectable
    />
  )
}
