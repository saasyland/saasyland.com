import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { dataGridPageSize } from "~/src/integrations/tanstack-table/table.preferences"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { orderFiltersQuery } from "~/src/modules/order/use-cases/get-order-filters"
import { getOrdersPageQuery } from "~/src/modules/order/use-cases/get-orders"

import { pageHead } from "~/src/lib/seo/seo"

import { AdminOrdersPending } from "~/src/presentation/components/custom/admin/payments/admin-orders-pending"
import { ORDER_GRID_ID, useOrderColumns } from "~/src/presentation/components/custom/admin/payments/order-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/styles/classes/page"

import { ROUTES } from "~/src/routes"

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

const ORDERS_NAMESPACE = "pages.admin.orders"
const NAMESPACES = [ORDERS_NAMESPACE, "countries"] as const

export const Route = createFileRoute("/admin/orders/")({
  beforeLoad: requirePermission({ order: ["read"] }),
  component: OrdersPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const pageSize = dataGridPageSize(ORDER_GRID_ID)
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: ORDERS_NAMESPACE }),
      preloadNamespaces({ locale, namespaces: NAMESPACES, queryClient: context.queryClient }),
      context.queryClient.query({ ...getOrdersPageQuery({ pageSize }), staleTime: "static" }),
      context.queryClient.query({ ...orderFiltersQuery, staleTime: "static" }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.ORDERS),
  pendingComponent: AdminOrdersPending,
  staticData: { namespaces: NAMESPACES },
})
