import { useMemo } from "react"

import { useCanOpen } from "~/src/hooks/use-permissions"

import { ADMIN_NAVIGATION } from "~/src/data/navigation"
import type { AdminNavigationGroup } from "~/src/data/navigation.constants"

export const useAdminNavigation = (): readonly AdminNavigationGroup[] => {
  const canOpen = useCanOpen()

  return useMemo(
    () =>
      ADMIN_NAVIGATION.map(({ items, key }) => ({ items: items.filter((item) => canOpen(item.to)), key })).filter(
        ({ items }) => items.length > 0,
      ),
    [canOpen],
  )
}
