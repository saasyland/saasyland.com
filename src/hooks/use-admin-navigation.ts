import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import { useRole } from "~/src/hooks/use-role"

import { ADMIN_NAVIGATION, type AdminNavigationGroup } from "~/src/data/navigation"

export const useAdminNavigation = (): readonly AdminNavigationGroup[] => {
  const role = useRole()

  return ADMIN_NAVIGATION.map(({ items, key }) => ({
    items: items.filter(({ permission }) => hasPermission({ permission, role })),
    key,
  })).filter(({ items }) => items.length > 0)
}
