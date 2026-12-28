import { useSyncExternalStore } from "react"

import { useQuery } from "@tanstack/react-query"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"
import { isMarkedSignedIn, subscribeToSessionMark } from "~/src/modules/session/session.document"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { ROUTES } from "~/src/routes"

const workspaceOf = (role: string | null | undefined): SiteNavigation["workspace"] =>
  hasPermission({ permission: { admin: ["access"] }, role }) ? ROUTES.ADMIN.INDEX : ROUTES.APP.INDEX

export const useVisitorWorkspace = (): SiteNavigation["workspace"] | undefined => {
  const isMarked = useSyncExternalStore(subscribeToSessionMark, isMarkedSignedIn, () => false)
  const { data } = useQuery({ ...getCurrentSessionQuery, enabled: isMarked })

  if (isMarked && data) {
    return workspaceOf(data.user.role)
  }
}
