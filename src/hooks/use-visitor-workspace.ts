import { useEffect } from "react"

import { useQuery } from "@tanstack/react-query"
import { useHydrated } from "@tanstack/react-router"
import { createClientOnlyFn } from "@tanstack/react-start"

import { isStaff } from "~/src/integrations/better-auth/auth.access"

import { SESSION_ATTRIBUTE } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { ROUTES } from "~/src/routes"

type Workspace = typeof ROUTES.ADMIN.INDEX | typeof ROUTES.APP.INDEX

const workspaceOf = (role: string | null | undefined): Workspace => (isStaff(role) ? ROUTES.ADMIN.INDEX : ROUTES.APP.INDEX)

const isMarkedSignedIn = createClientOnlyFn(() => document.documentElement.hasAttribute(SESSION_ATTRIBUTE))

const markSignedIn = createClientOnlyFn((signedIn: boolean) => document.documentElement.toggleAttribute(SESSION_ATTRIBUTE, signedIn))

export const useVisitorWorkspace = (): Workspace | undefined => {
  const hydrated = useHydrated()
  const { data, isSuccess } = useQuery({ ...getCurrentSessionQuery, enabled: hydrated && isMarkedSignedIn() })

  useEffect(() => {
    if (isSuccess) {
      markSignedIn(data !== null)
    }
  }, [data, isSuccess])

  if (!hydrated || !data) {
    return
  }

  return workspaceOf(data.user.role)
}
