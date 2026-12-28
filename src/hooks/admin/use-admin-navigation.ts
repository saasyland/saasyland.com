import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import type { AdminNavigation } from "~/src/modules/_core/types/admin-navigation"

import { usePermission } from "~/src/hooks/auth/use-permission"

export const useAdminNavigation = (): readonly AdminNavigation["group"][] => {
  const can = usePermission()

  return ADMIN_NAVIGATION.GROUPS.map(({ items, key }) => ({
    items: items.filter(({ permission }) => can(permission)),
    key,
  })).filter(({ items }) => items.some(Boolean))
}
