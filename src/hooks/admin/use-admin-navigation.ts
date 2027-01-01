import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import type { AdminNavigation } from "~/src/modules/_core/types/admin-navigation"

import { useCanOpen } from "~/src/hooks/auth/use-can-open"

export const useAdminNavigation = (): readonly AdminNavigation["group"][] => {
  const canOpen = useCanOpen()

  return ADMIN_NAVIGATION.GROUPS.map(({ items, key }) => ({
    items: items.filter(({ to }) => canOpen(to)),
    key,
  })).filter(({ items }) => items.some(Boolean))
}
