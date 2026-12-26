import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_ALIGN, DATA_GRID_FILTER, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import { FLAG_FILTERS } from "~/src/modules/_core/constants/pagination"
import { amountWithCode } from "~/src/modules/_core/utils/currency"
import { customerAccountIds } from "~/src/modules/order/order.accounts"
import type { Order } from "~/src/modules/order/order.types"

import { accountText } from "~/src/lib/admin/account-text"

import { CustomerNoAccount } from "~/src/presentation/components/custom/admin/payments/customer-no-account"
import { CustomerRevenueCell } from "~/src/presentation/components/custom/admin/payments/customer-revenue-cell"
import { CustomerSignedUpCell } from "~/src/presentation/components/custom/admin/payments/customer-signed-up-cell"
import { CustomerVerifiedCell } from "~/src/presentation/components/custom/admin/payments/customer-verified-cell"
import { OrderCustomer } from "~/src/presentation/components/custom/admin/payments/order-customer"
import { CustomerMachines } from "~/src/presentation/components/custom/admin/users/customer-machines"
import { DataGridDateTimeCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-time-cell"

import { CUSTOMER_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/payments"

type CustomerRow = Order["customerRow"]

export const CUSTOMER_GRID_ID = "customers"

const columnHelper = createColumnHelper<DataGridFeatures, CustomerRow>()

export const useCustomerColumns = (): DataGridColumn<CustomerRow>[] => {
  const t = useTranslations()

  return useMemo(() => {
    const flagOptions = FLAG_FILTERS.map((value) => ({ label: t(`pages.admin.customers.table.${value}`), value }))

    return columnHelper.columns([
      columnHelper.accessor("customerId", {
        cell: ({ getValue, row }) => <OrderCustomer customerId={getValue()} user={row.original.user} />,
        header: t("pages.admin.customers.table.headers.customer"),
        id: "customer",
        meta: {
          export: ({ customerId, user }) => (user ? accountText(user) : customerId),
          filter: { kind: DATA_GRID_FILTER.TEXT },
          pinned: DATA_GRID_PIN.START,
        },
        size: CUSTOMER_COLUMN_SIZES.customer,
      }),
      columnHelper.accessor((row) => row.user?.createdAt, {
        cell: ({ row }) => <CustomerSignedUpCell user={row.original.user} />,
        header: t("pages.admin.customers.table.headers.signedUpAt"),
        id: "signedUpAt",
        meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
        size: CUSTOMER_COLUMN_SIZES.signedUpAt,
      }),
      columnHelper.accessor((row) => row.user?.emailVerified, {
        cell: ({ row }) => <CustomerVerifiedCell user={row.original.user} />,
        enableSorting: false,
        header: t("pages.admin.customers.table.headers.emailVerified"),
        id: "emailVerified",
        meta: {
          export: ({ user }) => {
            if (user) {
              return user.emailVerified ? t("pages.admin.customers.table.yes") : t("pages.admin.customers.table.no")
            }

            return ""
          },

          filter: { kind: DATA_GRID_FILTER.SELECT, options: flagOptions },
          hidden: true,
        },
        size: CUSTOMER_COLUMN_SIZES.emailVerified,
      }),
      columnHelper.accessor("orders", {
        cell: ({ getValue }) => <span className="text-sm text-foreground tabular-nums">{getValue()}</span>,
        header: t("pages.admin.customers.table.headers.orders"),
        meta: { align: DATA_GRID_ALIGN.END, filter: { kind: DATA_GRID_FILTER.NUMBER_RANGE } },
        size: CUSTOMER_COLUMN_SIZES.orders,
      }),
      columnHelper.accessor("revenue", {
        cell: ({ getValue }) => <CustomerRevenueCell revenue={getValue()} />,
        enableSorting: false,
        header: t("pages.admin.customers.table.headers.revenue"),
        meta: { align: DATA_GRID_ALIGN.END, export: ({ revenue }) => revenue.map((money) => amountWithCode(money)).join("; ") },
        size: CUSTOMER_COLUMN_SIZES.revenue,
      }),
      columnHelper.accessor("lastOrderAt", {
        cell: ({ getValue }) => <DataGridDateTimeCell date={getValue()} />,
        header: t("pages.admin.customers.table.headers.lastOrderAt"),
        meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
        size: CUSTOMER_COLUMN_SIZES.lastOrderAt,
      }),
      columnHelper.accessor("user", {
        cell: ({ getValue, table }) => {
          const user = getValue()

          if (user) {
            return (
              <CustomerMachines accounts={customerAccountIds(table.getRowModel().rows.map(({ original }) => original))} userId={user.id} />
            )
          }

          return <CustomerNoAccount />
        },

        enableSorting: false,
        header: t("pages.admin.users.license.activations.header"),
        id: "machines",
        size: CUSTOMER_COLUMN_SIZES.machines,
      }),
    ])
  }, [t])
}
