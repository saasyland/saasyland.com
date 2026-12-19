import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { orderFiltersQuery } from "~/src/modules/order/use-cases/get-order-filters"
import { getOrdersPageQuery } from "~/src/modules/order/use-cases/get-orders"

import { dataGridPageSize } from "~/src/hooks/use-data-grid-preferences"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/theme/layout"

import { pageHead } from "~/src/lib/seo"

import { AdminOrdersPending } from "~/src/presentation/components/custom/admin/payments/admin-orders-pending"
import { ORDER_GRID_ID, useOrderColumns } from "~/src/presentation/components/custom/admin/payments/order-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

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

const PERMISSION: Permission = { order: ["read"] }

export const Route = createFileRoute("/admin/orders/")({
  beforeLoad: requirePermission(PERMISSION),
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
  staticData: { namespaces: NAMESPACES, permission: PERMISSION },
})
