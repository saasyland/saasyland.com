import { useSyncExternalStore } from "react"

import { useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import {
  type AdminPaletteGroups,
  type AdminPaletteItem,
  type AdminPaletteSearch,
  COMMAND_SEARCHES,
  type CommandSearch,
  useCommandSearches,
} from "~/src/hooks/use-command-searches"
import { useRole } from "~/src/hooks/use-role"

import { ADMIN_COMMAND_ACTIONS, ADMIN_NAVIGATION } from "~/src/data/navigation"

import { subscribeToWebStorage } from "~/src/lib/browser/web-storage"
import { paletteText } from "~/src/lib/navigation/command-palette"
import { type RecentCommand, recentCommandsFrom, storedRecentCommands } from "~/src/lib/navigation/recent-commands"

const PAGE_ITEMS = ADMIN_NAVIGATION.flatMap(({ items, key }) => items.map((item) => ({ group: key, item })))

const sourceOf = ({ group, to }: RecentCommand): Pick<CommandSearch, "icon" | "permission"> | undefined =>
  [...PAGE_ITEMS.map(({ item }) => item), ...ADMIN_COMMAND_ACTIONS].find((item) => item.to === to) ??
  COMMAND_SEARCHES.find((search) => search.label === group)

export const useAdminPaletteGroups = ({ query, text }: AdminPaletteSearch): AdminPaletteGroups => {
  const t = useTranslations()
  const stored = useSyncExternalStore(subscribeToWebStorage, storedRecentCommands)
  const role = useRole()

  const { contains } = useFilter({ sensitivity: "base" })
  const searches = useCommandSearches({ query, text })

  const recent = recentCommandsFrom(stored).flatMap((command) => {
    const source = sourceOf(command)

    return source && hasPermission({ permission: source.permission, role }) ? [{ ...command, icon: source.icon }] : []
  })
  const actions = ADMIN_COMMAND_ACTIONS.filter(({ permission }) => hasPermission({ permission, role })).map(({ icon, label, to }) => ({
    detail: "",
    group: "actions",
    icon,
    title: t(label),
    to,
  }))
  const pages = PAGE_ITEMS.filter(({ item: { permission } }) => hasPermission({ permission, role })).map(
    ({ group, item: { icon, label, to } }) => ({
      detail: t(`pages.admin.sidebar.groups.${group}`),
      group: "pages",
      icon,
      title: t(label),
      to,
    }),
  )

  const found = (items: readonly AdminPaletteItem[]): readonly AdminPaletteItem[] =>
    items.filter((item) => contains(paletteText(item), query))
  const groups = [
    { heading: t("components.custom.command-palette.groups.recent"), id: "recent", items: query === "" ? found(recent) : [] },
    { heading: t("components.custom.command-palette.groups.actions"), id: "actions", items: found(actions) },
    { heading: t("components.custom.command-palette.groups.pages"), id: "pages", items: found(pages) },
    ...searches.groups,
  ]

  return { groups: groups.filter(({ items }) => items.length > 0), isSearching: searches.isSearching }
}
