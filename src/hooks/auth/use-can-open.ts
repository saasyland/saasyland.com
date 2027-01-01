import { useRouter } from "@tanstack/react-router"

import { pagePermissions } from "~/src/integrations/better-auth/auth.access"

import { usePermission } from "~/src/hooks/auth/use-permission"

export const useCanOpen = (): ((path: string) => boolean) => {
  const router = useRouter()
  const can = usePermission()

  return (path) => {
    const [routes] = router.getMatchedRoutes(path)

    return pagePermissions(routes.map(({ options }) => options)).every((permission) => can(permission))
  }
}
