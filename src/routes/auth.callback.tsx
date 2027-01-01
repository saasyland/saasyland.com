import { createFileRoute, redirect } from "@tanstack/react-router"

import { requireSignedIn } from "~/src/integrations/better-auth/auth.guards"

import { workspaceOf } from "~/src/lib/account/visitor-workspace"

export const Route = createFileRoute("/auth/callback")({
  beforeLoad: async ({ buildLocation, cause, context, search }) => {
    const { session } = await requireSignedIn({ cause, context, location: { publicHref: search.redirect } })
    const workspace = buildLocation({ to: workspaceOf(session.user.role) })

    throw redirect({ href: search.redirect ?? workspace.publicHref, replace: true })
  },
})
