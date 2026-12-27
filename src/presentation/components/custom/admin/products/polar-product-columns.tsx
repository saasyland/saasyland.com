import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useFormatter, useTranslations } from "use-intl/react"

import { POLAR_PRODUCT_STATUS, POLAR_PRODUCT_STATUSES, type PolarProductStatus } from "~/src/integrations/polar/polar.constants"
import type { PolarCatalogueProduct } from "~/src/integrations/polar/polar.products"
import { ACTIONS_COLUMN_ID, DATA_GRID_ALIGN, DATA_GRID_FILTER, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import { amountWithCode } from "~/src/modules/_core/utils/currency"
import type { Order } from "~/src/modules/order/order.types"

import { usePolarProductText } from "~/src/hooks/use-polar-product-text"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

import { PolarProductActions } from "~/src/presentation/components/custom/admin/products/polar-product-actions"
import { PolarProductLicenseKeys } from "~/src/presentation/components/custom/admin/products/polar-product-license-keys"
import { PolarProductLink } from "~/src/presentation/components/custom/admin/products/polar-product-link"
import { PolarProductPrices } from "~/src/presentation/components/custom/admin/products/polar-product-prices"
import { PolarProductRevenue } from "~/src/presentation/components/custom/admin/products/polar-product-revenue"

import { POLAR_PRODUCT_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/products"

const POLAR_PRODUCT_STATUS_BADGES: Record<PolarProductStatus, BadgeVariant> = {
  [POLAR_PRODUCT_STATUS.ARCHIVED]: "destructive",
  [POLAR_PRODUCT_STATUS.DRAFT]: "warning",
  [POLAR_PRODUCT_STATUS.PRIVATE]: "neutral",
  [POLAR_PRODUCT_STATUS.PUBLIC]: "accent",
}

export interface PolarProductRow extends PolarCatalogueProduct, Pick<Order["productSales"], "revenue" | "sales"> {}

export const POLAR_PRODUCT_GRID_ID = "polar-products"

const LIST_SEPARATOR = "; "

const columnHelper = createColumnHelper<DataGridFeatures, PolarProductRow>()

export const usePolarProductColumns = (): DataGridColumn<PolarProductRow>[] => {
  const t = useTranslations("pages.admin.products.table")
  const format = useFormatter()

  const { licenseKeyText, priceText } = usePolarProductText()

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("name", {
          cell: ({ row: { original } }) => (
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium text-foreground">{original.name}</span>
              {Boolean(original.description) && <span className="truncate text-spec text-muted-foreground">{original.description}</span>}
            </div>
          ),

          header: t("headers.product"),
          id: "product",
          meta: { filter: { kind: DATA_GRID_FILTER.TEXT }, pinned: DATA_GRID_PIN.START },
          size: POLAR_PRODUCT_COLUMN_SIZES.product,
          sortFn: "text",
        }),
        columnHelper.accessor("prices", {
          cell: ({ row: { original } }) => <PolarProductPrices prices={original.prices} recurrence={original.recurrence} />,
          enableSorting: false,
          header: t("headers.prices"),
          meta: {
            export: ({ prices, recurrence }) =>
              prices.map((price) => priceText({ money: amountWithCode, price, recurrence })).join(LIST_SEPARATOR),
          },
          size: POLAR_PRODUCT_COLUMN_SIZES.prices,
        }),
        columnHelper.accessor("licenseKeys", {
          cell: ({ getValue }) => <PolarProductLicenseKeys licenseKeys={getValue()} />,
          enableSorting: false,
          header: t("headers.licenseKeys"),
          meta: { export: ({ licenseKeys }) => licenseKeys.map((licenseKey) => licenseKeyText(licenseKey)).join(LIST_SEPARATOR) },
          size: POLAR_PRODUCT_COLUMN_SIZES.licenseKeys,
        }),
        columnHelper.accessor("status", {
          cell: ({ getValue }) => <Badge variant={POLAR_PRODUCT_STATUS_BADGES[getValue()]}>{t(`statusLabels.${getValue()}`)}</Badge>,
          header: t("headers.status"),
          meta: {
            export: ({ status }) => t(`statusLabels.${status}`),

            filter: {
              kind: DATA_GRID_FILTER.MULTI_SELECT,
              options: POLAR_PRODUCT_STATUSES.map((value) => ({ label: t(`statusLabels.${value}`), value })),
            },
          },
          size: POLAR_PRODUCT_COLUMN_SIZES.status,
          sortFn: "text",
        }),
        columnHelper.accessor("sales", {
          cell: ({ getValue }) => <span className="text-sm text-foreground tabular-nums">{format.number(getValue())}</span>,
          header: t("headers.sales"),
          meta: { align: DATA_GRID_ALIGN.END, filter: { kind: DATA_GRID_FILTER.NUMBER_RANGE } },
          size: POLAR_PRODUCT_COLUMN_SIZES.sales,
          sortFn: "basic",
        }),
        columnHelper.accessor("revenue", {
          cell: ({ getValue }) => <PolarProductRevenue revenue={getValue()} />,
          enableSorting: false,
          header: t("headers.revenue"),
          meta: {
            align: DATA_GRID_ALIGN.END,
            export: ({ revenue }) => revenue.map((money) => amountWithCode(money)).join(LIST_SEPARATOR),
          },
          size: POLAR_PRODUCT_COLUMN_SIZES.revenue,
        }),
        columnHelper.accessor("id", {
          cell: ({ row }) => <PolarProductLink product={row.original} />,
          enableSorting: false,
          header: t("headers.polar"),
          id: "polar",
          meta: { export: ({ polarUrl }) => polarUrl },
          size: POLAR_PRODUCT_COLUMN_SIZES.polar,
        }),
        columnHelper.display({ cell: ({ row }) => <PolarProductActions product={row.original} />, id: ACTIONS_COLUMN_ID }),
      ]),
    [format, licenseKeyText, priceText, t],
  )
}
