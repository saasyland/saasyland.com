import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { amountWithCode } from "~/src/modules/_core/utils/currency"

import { usePolarProductText } from "~/src/hooks/admin/use-polar-product-text"
import { useFormat } from "~/src/hooks/intl/use-format"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

import { PolarProductActions } from "~/src/presentation/components/custom/admin/products/polar-product-actions"
import { PolarProductLicenseKeys } from "~/src/presentation/components/custom/admin/products/polar-product-license-keys"
import { PolarProductLink } from "~/src/presentation/components/custom/admin/products/polar-product-link"
import { PolarProductPrices } from "~/src/presentation/components/custom/admin/products/polar-product-prices"
import { PolarProductRevenue } from "~/src/presentation/components/custom/admin/products/polar-product-revenue"

import { POLAR_PRODUCT_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/products"

const POLAR_PRODUCT_STATUS_BADGES: Record<(typeof POLAR.PRODUCT.STATUSES)[number], BadgeVariant> = {
  [POLAR.PRODUCT.STATUS.ARCHIVED]: "destructive",
  [POLAR.PRODUCT.STATUS.DRAFT]: "warning",
  [POLAR.PRODUCT.STATUS.PRIVATE]: "neutral",
  [POLAR.PRODUCT.STATUS.PUBLIC]: "accent",
}

export const POLAR_PRODUCT_GRID_ID = "polar-products"

const LIST_SEPARATOR = "; "

const columnHelper = createColumnHelper<Table["features"], Polar["productRow"]>()

export const usePolarProductColumns = (): Table<Polar["productRow"]>["columnDef"][] => {
  const t = useTranslations("pages.admin.products.table")
  const format = useFormat()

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
          meta: { filter: { kind: TABLE.FILTER.TEXT }, pinned: TABLE.PIN.START },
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
              kind: TABLE.FILTER.MULTI_SELECT,
              options: POLAR.PRODUCT.STATUSES.map((value) => ({ label: t(`statusLabels.${value}`), value })),
            },
          },
          size: POLAR_PRODUCT_COLUMN_SIZES.status,
          sortFn: "text",
        }),
        columnHelper.accessor("sales", {
          cell: ({ getValue }) => <span className="text-sm text-foreground tabular-nums">{format.number(getValue())}</span>,
          header: t("headers.sales"),
          meta: { align: TABLE.ALIGN.END, filter: { kind: TABLE.FILTER.NUMBER_RANGE } },
          size: POLAR_PRODUCT_COLUMN_SIZES.sales,
          sortFn: "basic",
        }),
        columnHelper.accessor("revenue", {
          cell: ({ getValue }) => <PolarProductRevenue revenue={getValue()} />,
          enableSorting: false,
          header: t("headers.revenue"),
          meta: {
            align: TABLE.ALIGN.END,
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
        columnHelper.display({ cell: ({ row }) => <PolarProductActions product={row.original} />, id: TABLE.ACTIONS_COLUMN_ID }),
      ]),
    [format, licenseKeyText, priceText, t],
  )
}
