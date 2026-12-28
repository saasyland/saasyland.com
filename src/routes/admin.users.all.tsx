import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { addressRequest } from "~/src/integrations/tanstack-table/table.view"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import { userZodSchemas } from "~/src/modules/user/user.zod"

import { pageHead } from "~/src/lib/seo/page-head"

import { AdminUsersAllPending } from "~/src/presentation/components/custom/admin/users/admin-users-all-pending"
import { CreateUserDialog } from "~/src/presentation/components/custom/admin/users/create-user-dialog"
import { USER_GRID_ID, useUserColumns } from "~/src/presentation/components/custom/admin/users/user-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"

const UsersAllPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.table")
  const columns = useUserColumns()

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <div className="flex justify-end">
        <CreateUserDialog />
      </div>

      <DataGrid
        columns={columns}
        empty={t("empty")}
        id={USER_GRID_ID}
        label={t("label")}
        query={(request) => getUsersPageQuery(userZodSchemas.getUsers.parse(request))}
        search={t("search")}
        selectable
      />
    </div>
  )
}

export const Route = createFileRoute("/admin/users/all")({
  component: UsersAllPage,

  loader: async ({ context: { queryClient, tables } }) => {
    const request = userZodSchemas.getUsers.safeParse(addressRequest({ id: USER_GRID_ID, tables }))

    if (request.success) {
      await queryClient.query({ ...getUsersPageQuery(request.data), staleTime: "static" })
    }
  },

  head: pageHead,
  pendingComponent: AdminUsersAllPending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.USERS.INDEX },
})
