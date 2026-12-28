import { useSyncExternalStore } from "react"

import { useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import type { CommandPalette } from "~/src/modules/_core/types/command-palette"

import { COMMAND_SEARCHES, useCommandSearches } from "~/src/hooks/admin/use-command-searches"
import { usePermission } from "~/src/hooks/auth/use-permission"

import { subscribeToWebStorage } from "~/src/lib/browser/web-storage"
import { paletteText } from "~/src/lib/navigation/command-palette"
import { recentCommandsFrom, storedRecentCommands } from "~/src/lib/navigation/recent-commands"

const PALETTE_GROUP = {
  ACTIONS: "actions",
  PAGES: "pages",
  RECENT: "recent",
} as const

const PAGE_ITEMS = ADMIN_NAVIGATION.GROUPS.flatMap(({ items, key }) => items.map((item) => ({ group: key, item })))

const sourceOf = ({ group, to }: CommandPalette["recentCommand"]): Pick<CommandPalette["search"], "icon" | "permission"> | undefined =>
  [...PAGE_ITEMS.map(({ item }) => item), ...ADMIN_NAVIGATION.COMMAND_ACTIONS].find((item) => item.to === to) ??
  COMMAND_SEARCHES.find((search) => search.label === group)

export const useAdminPaletteGroups = ({ query, text }: CommandPalette["adminSearch"]): CommandPalette["adminGroups"] => {
  const t = useTranslations()
  const stored = useSyncExternalStore(subscribeToWebStorage, storedRecentCommands)

  const can = usePermission()

  const { contains } = useFilter({ sensitivity: "base" })
  const searches = useCommandSearches({ query, text })

  const recent = recentCommandsFrom(stored).flatMap((command) => {
    const source = sourceOf(command)

    return source && can(source.permission) ? [{ ...command, icon: source.icon }] : []
  })

  const actions = ADMIN_NAVIGATION.COMMAND_ACTIONS.filter(({ permission }) => can(permission)).map(({ icon, label, to }) => ({
    detail: "",
    group: PALETTE_GROUP.ACTIONS,
    icon,
    title: t(label),
    to,
  }))

  const pages = PAGE_ITEMS.filter(({ item: { permission } }) => can(permission)).map(({ group, item: { icon, label, to } }) => ({
    detail: t(`pages.admin.sidebar.groups.${group}`),
    group: PALETTE_GROUP.PAGES,
    icon,
    title: t(label),
    to,
  }))

  const found = (items: readonly CommandPalette["adminItem"][]): readonly CommandPalette["adminItem"][] =>
    items.filter((item) => contains(paletteText(item), query))
  const groups = [
    {
      heading: t("components.custom.command-palette.groups.recent"),
      id: PALETTE_GROUP.RECENT,
      items: query.length === 0 ? found(recent) : [],
    },
    { heading: t("components.custom.command-palette.groups.actions"), id: PALETTE_GROUP.ACTIONS, items: found(actions) },
    { heading: t("components.custom.command-palette.groups.pages"), id: PALETTE_GROUP.PAGES, items: found(pages) },
    ...searches.groups,
  ]

  return { groups: groups.filter(({ items }) => items.some(Boolean)), isSearching: searches.isSearching }
}
