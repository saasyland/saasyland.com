import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import * as zod from "zod"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"
import { invitationQuery } from "~/src/modules/invitation/use-cases/get-invitation"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { onlyDeclaredSearch, searchText } from "~/src/lib/search-params"
import { pageHead } from "~/src/lib/seo"

import { AcceptInvitation } from "~/src/presentation/components/custom/auth/accept-invitation"
import { AcceptInvitationPending } from "~/src/presentation/components/custom/auth/accept-invitation-pending"
import { AcceptInvitationUnavailable } from "~/src/presentation/components/custom/auth/accept-invitation-unavailable"

import { ROUTES } from "~/src/routes"

const inviteSearchSchema = zod.object({ token: searchText() })

const InvitePage = (): JSX.Element => {
  const request = invitationZodSchemas.getInvitation.safeParse(Route.useSearch())

  if (!request.success) {
    return <AcceptInvitationUnavailable />
  }

  return <AcceptInvitation token={request.data.token} />
}

const NAMESPACE = "pages.auth.invite"

export const Route = createFileRoute("/auth/invite")({
  validateSearch: inviteSearchSchema,
  search: { middlewares: [onlyDeclaredSearch(inviteSearchSchema)] },
  component: InvitePage,
  loaderDeps: ({ search: { token } }) => ({ token }),

  loader: async ({ context, deps }) => {
    const locale = getCurrentLocale()
    const request = invitationZodSchemas.getInvitation.safeParse(deps)
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
      context.queryClient.query({ ...getCurrentSessionQuery, staleTime: "static" }),
      ...(request.success ? [context.queryClient.query({ ...invitationQuery(request.data), staleTime: "static" })] : []),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.AUTH.INVITE),
  pendingComponent: AcceptInvitationPending,
  staticData: { namespaces: [NAMESPACE] },
})
