import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"
import { invitationQuery } from "~/src/modules/invitation/use-cases/get-invitation"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { onlyDeclaredSearch } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/page-head"

import { AcceptInvitation } from "~/src/presentation/components/custom/auth/accept-invitation"
import { AcceptInvitationPending } from "~/src/presentation/components/custom/auth/accept-invitation-pending"
import { AcceptInvitationUnavailable } from "~/src/presentation/components/custom/auth/accept-invitation-unavailable"

const InvitePage = (): JSX.Element => {
  const { success } = invitationZodSchemas.tokenInput.safeParse(Route.useSearch())

  if (success) {
    return <AcceptInvitation />
  }

  return <AcceptInvitationUnavailable />
}

export const Route = createFileRoute("/auth/invite")({
  validateSearch: authZodSchemas.tokenSearch,
  search: { middlewares: [onlyDeclaredSearch(authZodSchemas.tokenSearch)] },
  component: InvitePage,
  loaderDeps: ({ search: { token } }) => ({ token }),

  loader: async ({ context, deps }) => {
    const request = invitationZodSchemas.tokenInput.safeParse(deps)
    await Promise.all([
      context.queryClient.query({ ...getCurrentSessionQuery, staleTime: "static" }),
      ...(request.success ? [context.queryClient.query({ ...invitationQuery(request.data), staleTime: "static" })] : []),
    ])
  },

  head: pageHead,
  pendingComponent: AcceptInvitationPending,
  staticData: { namespace: NAMESPACES.PAGES.AUTH.INVITE },
})
