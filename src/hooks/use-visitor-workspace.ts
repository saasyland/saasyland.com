import { useSyncExternalStore } from "react"

import { noop, useQuery } from "@tanstack/react-query"

import { STAFF_PERMISSION, hasPermission } from "~/src/integrations/better-auth/auth.access"

import { isMarkedSignedIn } from "~/src/modules/session/session.document"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { ROUTES } from "~/src/routes"

type Workspace = typeof ROUTES.ADMIN.INDEX | typeof ROUTES.APP.INDEX

const workspaceOf = (role: string | null | undefined): Workspace =>
  hasPermission({ permission: STAFF_PERMISSION, role }) ? ROUTES.ADMIN.INDEX : ROUTES.APP.INDEX

const subscribeToMark = (): (() => void) => noop

const isMarkedOnServer = (): boolean => false

export const useVisitorWorkspace = (): Workspace | undefined => {
  const isMarked = useSyncExternalStore(subscribeToMark, isMarkedSignedIn, isMarkedOnServer)
  const { data } = useQuery({ ...getCurrentSessionQuery, enabled: isMarked })

  if (!isMarked || data?.user === undefined) {
    return
  }

  return workspaceOf(data.user.role)
}
