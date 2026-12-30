import { useSyncExternalStore } from "react"

import { useQuery } from "@tanstack/react-query"

import { isMarkedSignedIn, subscribeToSessionMark } from "~/src/modules/session/session.document"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { workspaceOf } from "~/src/lib/account/visitor-workspace"

export const useVisitorWorkspace = (): string | undefined => {
  const isMarked = useSyncExternalStore(subscribeToSessionMark, isMarkedSignedIn, () => false)
  const { data } = useQuery({ ...getCurrentSessionQuery, enabled: isMarked })

  if (isMarked && data) {
    return workspaceOf(data.user.role)
  }
}
