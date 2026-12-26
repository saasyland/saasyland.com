import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { dataGridPageSize } from "~/src/integrations/tanstack-table/table.preferences"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { getCustomersPageQuery } from "~/src/modules/order/use-cases/get-customers"

import { pageHead } from "~/src/lib/seo/seo"

import { AdminCustomersPending } from "~/src/presentation/components/custom/admin/payments/admin-customers-pending"
import { CUSTOMER_GRID_ID, useCustomerColumns } from "~/src/presentation/components/custom/admin/payments/customer-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"

import { ROUTES } from "~/src/routes"

const CustomersPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.customers")
  const columns = useCustomerColumns()

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t("description")}</p>

      <DataGrid
        columns={columns}
        empty={t("table.empty")}
        id={CUSTOMER_GRID_ID}
        label={t("metadata.title")}
        query={(request) => getCustomersPageQuery(orderZodSchemas.getCustomers.parse(request))}
        search={t("search")}
        selectable
      />
    </div>
  )
}

const NAMESPACE = "pages.admin.customers"

export const Route = createFileRoute("/admin/users/customers")({
  beforeLoad: requirePermission({ order: ["read"] }),
  component: CustomersPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const pageSize = dataGridPageSize(CUSTOMER_GRID_ID)
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
      context.queryClient.query({ ...getCustomersPageQuery({ pageSize }), staleTime: "static" }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.USERS.CUSTOMERS),
  pendingComponent: AdminCustomersPending,
  staticData: { namespaces: [NAMESPACE] },
})
