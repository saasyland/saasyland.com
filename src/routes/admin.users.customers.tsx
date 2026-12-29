import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { addressRequest } from "~/src/integrations/tanstack-table/table.view"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { getCustomersPageQuery } from "~/src/modules/order/use-cases/get-customers"

import { pageHead } from "~/src/lib/seo/page-head"

import { AdminCustomersPending } from "~/src/presentation/components/custom/admin/payments/admin-customers-pending"
import { CUSTOMER_GRID_ID, useCustomerColumns } from "~/src/presentation/components/custom/admin/payments/customer-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"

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

export const Route = createFileRoute("/admin/users/customers")({
  beforeLoad: requirePermission({ order: ["read"] }),
  component: CustomersPage,

  loader: async ({ context: { queryClient, tables } }) => {
    const request = orderZodSchemas.getCustomers.safeParse(addressRequest({ id: CUSTOMER_GRID_ID, tables }))

    if (request.success) {
      await queryClient.query({ ...getCustomersPageQuery(request.data), staleTime: "static" })
    }
  },

  head: pageHead,
  pendingComponent: AdminCustomersPending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.CUSTOMERS },
})
