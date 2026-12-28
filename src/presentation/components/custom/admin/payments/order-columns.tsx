import { useMemo } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { amountWithCode } from "~/src/modules/_core/utils/currency"
import { ORDER } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { orderFiltersQuery } from "~/src/modules/order/use-cases/get-order-filters"

import { useDiscountLabel } from "~/src/hooks/admin/use-discount-label"

import { accountText } from "~/src/lib/admin/account-text"

import { OrderCustomer } from "~/src/presentation/components/custom/admin/payments/order-customer"
import { OrderDiscountCell } from "~/src/presentation/components/custom/admin/payments/order-discount-cell"
import { OrderPlacedCell } from "~/src/presentation/components/custom/admin/payments/order-placed-cell"
import { OrderRefundedCell } from "~/src/presentation/components/custom/admin/payments/order-refunded-cell"
import { OrderStatusBadge } from "~/src/presentation/components/custom/admin/payments/order-status-badge"
import { OrderTotalCell } from "~/src/presentation/components/custom/admin/payments/order-total-cell"
import { DataGridCountryCell } from "~/src/presentation/components/custom/data-grid/data-grid-country-cell"

import { ORDER_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/payments"

export const ORDER_GRID_ID = "orders"

const columnHelper = createColumnHelper<Table["features"], Order["listRow"]>()

export const useOrderColumns = (): Table<Order["listRow"]>["columnDef"][] => {
  const t = useTranslations()
  const discountLabel = useDiscountLabel()

  const { countries, discounts, products } = useSuspenseQuery(orderFiltersQuery).data

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("placedAt", {
          cell: ({ getValue, row }) => <OrderPlacedCell id={row.original.id} placedAt={getValue()} />,
          header: t("pages.admin.orders.table.headers.placedAt"),
          meta: { filter: { kind: TABLE.FILTER.DATE_RANGE }, pinned: TABLE.PIN.START },
          size: ORDER_COLUMN_SIZES.placedAt,
        }),
        columnHelper.accessor("customerId", {
          cell: ({ getValue, row }) => <OrderCustomer customerId={getValue()} user={row.original.user} />,
          enableSorting: false,
          header: t("pages.admin.orders.table.headers.customer"),
          id: "customer",
          meta: {
            export: ({ customerId, user }) => (user ? accountText(user) : customerId),
            filter: { kind: TABLE.FILTER.TEXT },
          },
          size: ORDER_COLUMN_SIZES.customer,
        }),
        columnHelper.accessor("description", {
          cell: ({ getValue }) => <span className="text-sm text-foreground">{getValue()}</span>,
          enableSorting: false,
          header: t("pages.admin.orders.table.headers.product"),
          id: "product",
          meta: { filter: { kind: TABLE.FILTER.MULTI_SELECT, options: products.map(({ id, name }) => ({ label: name, value: id })) } },
          size: ORDER_COLUMN_SIZES.product,
        }),
        columnHelper.accessor("total", {
          cell: ({ getValue, row }) => <OrderTotalCell money={getValue()} refunded={row.original.refunded} />,
          header: t("pages.admin.orders.table.headers.totalAmount"),
          id: "totalAmount",
          meta: {
            align: TABLE.ALIGN.END,
            export: ({ total }) => amountWithCode(total),
            filter: { kind: TABLE.FILTER.NUMBER_RANGE },
          },
          size: ORDER_COLUMN_SIZES.totalAmount,
        }),
        columnHelper.accessor("refunded", {
          cell: ({ getValue }) => <OrderRefundedCell refunded={getValue()} />,
          header: t("pages.admin.orders.table.headers.refundedAmount"),
          id: "refundedAmount",
          meta: { align: TABLE.ALIGN.END, export: ({ refunded }) => amountWithCode(refunded), hidden: true },
          size: ORDER_COLUMN_SIZES.refundedAmount,
        }),
        columnHelper.accessor("discount", {
          cell: ({ getValue }) => <OrderDiscountCell discount={getValue()} />,
          enableSorting: false,
          header: t("pages.admin.orders.table.headers.discount"),
          meta: {
            export: ({ discount }) => (discount ? discountLabel(discount) : ""),

            filter: {
              kind: TABLE.FILTER.SELECT,
              options: [
                ...ORDER.DISCOUNT_FILTERS.map((value) => ({ label: t(`pages.admin.orders.filters.discounts.${value}`), value })),
                ...discounts.map((discount) => ({ label: discountLabel(discount), value: discount.id })),
              ],
            },
          },
          size: ORDER_COLUMN_SIZES.discount,
        }),
        columnHelper.accessor("billingCountry", {
          cell: ({ getValue }) => <DataGridCountryCell country={getValue() ?? ""} fallback={t("pages.admin.orders.table.noCountry")} />,
          enableSorting: false,
          header: t("pages.admin.orders.table.headers.country"),
          id: "country",
          meta: {
            export: ({ billingCountry }) => billingCountry ?? "",
            filter: { kind: TABLE.FILTER.MULTI_SELECT, options: countries.map((value) => ({ label: t(`countries.${value}`), value })) },
          },
          size: ORDER_COLUMN_SIZES.country,
        }),
        columnHelper.accessor("status", {
          cell: ({ getValue }) => <OrderStatusBadge status={getValue()} />,
          header: t("pages.admin.orders.table.headers.status"),
          meta: {
            export: ({ status }) => t(`pages.admin.orders.status.${status}`),

            filter: {
              kind: TABLE.FILTER.MULTI_SELECT,
              options: ORDER.STATUSES.map((value) => ({ label: t(`pages.admin.orders.status.${value}`), value })),
            },
          },
          size: ORDER_COLUMN_SIZES.status,
        }),
      ]),
    [countries, discountLabel, discounts, products, t],
  )
}
