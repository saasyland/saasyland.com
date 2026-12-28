import { useMatch } from "@tanstack/react-router"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import type { Settings } from "~/src/modules/_core/types/settings"

import { usePermission } from "~/src/hooks/auth/use-permission"

import { ROUTES } from "~/src/routes"

export const useSettingsTabs = (): readonly Settings["entry"][] => {
  const can = usePermission()
  const adminSettings = useMatch({ from: ROUTES.ADMIN.SETTINGS, shouldThrow: false })

  const tabs: readonly Settings["entry"][] = adminSettings ? SETTINGS.TABS.ADMIN : SETTINGS.TABS.APP

  return tabs.filter(({ permission }) => !permission || can(permission))
}
