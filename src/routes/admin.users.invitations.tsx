import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { listInvitationsQuery } from "~/src/modules/invitation/use-cases/list-invitations"

import { pageHead } from "~/src/lib/seo/page-head"

import { AdminUsersInvitationsPending } from "~/src/presentation/components/custom/admin/users/admin-users-invitations-pending"
import { InvitationList } from "~/src/presentation/components/custom/admin/users/invitation-list"
import { InviteUserDialog } from "~/src/presentation/components/custom/admin/users/invite-user-dialog"

const InvitationsPage = (): JSX.Element => (
  <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
    <div className="flex justify-end">
      <InviteUserDialog />
    </div>

    <InvitationList />
  </div>
)

export const Route = createFileRoute("/admin/users/invitations")({
  component: InvitationsPage,

  loader: async ({ context }) => {
    await context.queryClient.query({ ...listInvitationsQuery, staleTime: "static" })
  },

  head: pageHead,
  pendingComponent: AdminUsersInvitationsPending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.USERS.INDEX, sharedNamespaces: [NAMESPACES.PAGES.ADMIN.USERS.INVITATIONS] },
})
