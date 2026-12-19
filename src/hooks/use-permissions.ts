import { useQuery } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"

import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"
import { opensPage } from "~/src/integrations/better-auth/auth.routes"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { permitted } from "~/src/lib/permissions"

const useRole = () => useQuery({ ...getCurrentSessionQuery, enabled: false, select: (session) => session?.user.role }).data

export const usePermission = (permission: Permission): boolean => hasPermission({ permission, role: useRole() })

export const usePermitted = <Item extends { readonly permission: Permission }>(items: readonly Item[]): readonly Item[] =>
  permitted({ items, role: useRole() })

export const useCanOpen = (): ((to: string) => boolean) => {
  const router = useRouter()
  const role = useRole()

  return (to) => {
    const [matchedRoutes] = router.getMatchedRoutes(to)

    return matchedRoutes.every(({ options }) => opensPage({ pagePermission: options.staticData ?? {}, role }))
  }
}
