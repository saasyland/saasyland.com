import type { QueryClient } from "@tanstack/react-query"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import { isMarkedSignedIn } from "~/src/modules/session/session.document"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { ROUTES } from "~/src/routes"

export const workspaceOf = (role?: string | null): string =>
  hasPermission({ permission: { admin: ["access"] }, role }) ? ROUTES.ADMIN.INDEX : ROUTES.APP.INDEX

export const visitorWorkspaces = async (queryClient: QueryClient): Promise<readonly string[]> => {
  if (isMarkedSignedIn()) {
    const session = await queryClient.query(getCurrentSessionQuery)

    return session ? [workspaceOf(session.user.role)] : []
  }

  return []
}
