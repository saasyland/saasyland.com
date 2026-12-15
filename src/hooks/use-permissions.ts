import { useCallback } from "react"

import { useQuery } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"

import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"
import { opensPage } from "~/src/integrations/better-auth/auth.routes"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

const useRole = (): string | null | undefined => useQuery({ ...getCurrentSessionQuery, select: (session) => session?.user.role }).data

export const usePermits = (): ((permission: Permission) => boolean) => {
  const role = useRole()

  return useCallback((permission: Permission) => hasPermission({ permission, role }), [role])
}

export const useCanOpen = (): ((to: string) => boolean) => {
  const router = useRouter()
  const role = useRole()

  return useCallback(
    (to: string) => router.getMatchedRoutes(to)[0].every(({ options }) => opensPage(role, options.staticData ?? {})),
    [role, router],
  )
}
