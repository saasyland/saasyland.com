import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"

import { userActivationsQuery } from "~/src/modules/license/use-cases/get-user-activations"
import { loadUserLicense } from "~/src/modules/license/use-cases/load-user-license"
import { userOrdersQuery } from "~/src/modules/order/use-cases/get-user-orders"
import { userSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { userQuery } from "~/src/modules/user/use-cases/get-user"
import { getUserInitials } from "~/src/modules/user/user.utils"
import { userWithdrawalsQuery } from "~/src/modules/withdrawal/use-cases/get-user-withdrawals"

import { pageHead } from "~/src/lib/seo/page-head"

import { Avatar, AvatarFallback, AvatarImage } from "~/src/presentation/components/shadcn/avatar"

import { UserOrders } from "~/src/presentation/components/custom/admin/payments/user-orders"
import { AdminUserProfilePending } from "~/src/presentation/components/custom/admin/users/admin-user-profile-pending"
import { UserActions } from "~/src/presentation/components/custom/admin/users/user-actions"
import { UserDetails } from "~/src/presentation/components/custom/admin/users/user-details"
import { UserLicense } from "~/src/presentation/components/custom/admin/users/user-license"
import { UserSessions } from "~/src/presentation/components/custom/admin/users/user-sessions"
import { UserWithdrawals } from "~/src/presentation/components/custom/admin/users/user-withdrawals"

const UserProfilePage = (): JSX.Element => {
  const { userId } = Route.useParams()

  const user = useSuspenseQuery(userQuery({ userId })).data

  return (
    <div className="custom-scrollbar flex min-h-0 w-full flex-1 animate-in flex-col gap-6 overflow-y-auto pb-6 duration-500 fade-in-50">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar className="size-12 shrink-0 border border-border">
            {user.image && <AvatarImage alt={user.name} src={user.image} />}
            <AvatarFallback className="bg-muted text-sm font-semibold text-foreground">{getUserInitials(user.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h2 className="truncate text-title font-semibold text-foreground">{user.name}</h2>
            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
          </div>
        </div>
        <UserActions user={user} />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,24rem)_1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <UserDetails />
          <UserLicense />
          <UserWithdrawals />
          <UserOrders />
        </div>
        <UserSessions />
      </div>
    </div>
  )
}

export const Route = createFileRoute("/admin/users/$userId")({
  component: UserProfilePage,

  loader: async ({ context, params }) => {
    const [user] = await Promise.all([
      context.queryClient.query(userQuery({ userId: params.userId })),
      context.queryClient.query({ ...userSessionsQuery({ userId: params.userId }), staleTime: "static" }),
      loadUserLicense({ queryClient: context.queryClient, userId: params.userId }),
      context.queryClient.query({ ...userActivationsQuery({ userIds: [params.userId] }), staleTime: "static" }),
      context.queryClient.query({ ...userWithdrawalsQuery({ userId: params.userId }), staleTime: "static" }),
      context.queryClient.query({ ...userOrdersQuery({ userId: params.userId }), staleTime: "static" }),
    ])

    return { metadata: { title: user.name } }
  },

  head: pageHead,
  pendingComponent: AdminUserProfilePending,
  staticData: { permission: { session: ["list"], user: ["get"] } },
})
