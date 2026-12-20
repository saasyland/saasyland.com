import { createFileRoute, redirect } from "@tanstack/react-router"

import { AdminUsersAllPending } from "~/src/presentation/components/custom/admin/users/admin-users-all-pending"

import { ROUTES } from "~/src/routes"

export const Route = createFileRoute("/admin/users/")({
  beforeLoad: () => {
    throw redirect({ to: ROUTES.ADMIN.USERS.ALL })
  },

  pendingComponent: AdminUsersAllPending,
})
