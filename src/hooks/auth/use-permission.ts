import { useQuery } from "@tanstack/react-query"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

export const usePermission = (): ((permission: Auth["permission"]) => boolean) => {
  const { data } = useQuery({ ...getCurrentSessionQuery, enabled: false })

  return (permission) => hasPermission({ permission, role: data?.user.role })
}
