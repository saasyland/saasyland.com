import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { addressRequest } from "~/src/integrations/tanstack-table/table.view"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { orderFiltersQuery } from "~/src/modules/order/use-cases/get-order-filters"
import { getOrdersPageQuery } from "~/src/modules/order/use-cases/get-orders"

import { pageHead } from "~/src/lib/seo/page-head"

import { AdminOrdersPending } from "~/src/presentation/components/custom/admin/payments/admin-orders-pending"
import { ORDER_GRID_ID, useOrderColumns } from "~/src/presentation/components/custom/admin/payments/order-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/styles/classes/page"

const OrdersPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.orders")
  const columns = useOrderColumns()

  return (
    <div className={ADMIN_PAGE_CLASS}>
      <PageHeader description={t("description")} title={t("title")} />

      <DataGrid
        columns={columns}
        empty={t("empty")}
        emptyDescription={t("emptyDescription")}
        id={ORDER_GRID_ID}
        label={t("title")}
        query={(request) => getOrdersPageQuery(orderZodSchemas.getOrders.parse(request))}
        search={t("filters.search")}
        selectable
      />
    </div>
  )
}

export const Route = createFileRoute("/admin/orders/")({
  beforeLoad: requirePermission({ order: ["read"] }),
  component: OrdersPage,

  loader: async ({ context: { queryClient, tables } }) => {
    const request = orderZodSchemas.getOrders.safeParse(addressRequest({ id: ORDER_GRID_ID, tables }))

    await Promise.all([
      request.success && queryClient.query({ ...getOrdersPageQuery(request.data), staleTime: "static" }),
      queryClient.query({ ...orderFiltersQuery, staleTime: "static" }),
    ])
  },

  head: pageHead,
  pendingComponent: AdminOrdersPending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.ORDERS, sharedNamespaces: [NAMESPACES.COUNTRIES] },
})
