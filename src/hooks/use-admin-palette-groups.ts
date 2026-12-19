import { useMemo, useSyncExternalStore } from "react"

import { type UseQueryOptions, useQueries, useQuery } from "@tanstack/react-query"
import { BookOpen, GraduationCap, History, type LucideIcon, ReceiptText, UserRound } from "lucide-react"
import { useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { SEARCH_TEXT_MIN_LENGTH } from "~/src/modules/_core/constants/search"
import { type SearchHit } from "~/src/modules/_core/utils/search"
import { searchCoursesQuery } from "~/src/modules/course/use-cases/search-courses"
import { searchLessonsQuery } from "~/src/modules/lesson/use-cases/search-lessons"
import { searchOrdersQuery } from "~/src/modules/order/use-cases/search-orders"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { searchUsersQuery } from "~/src/modules/user/use-cases/search-users"

import { useCanOpen } from "~/src/hooks/use-permissions"

import { ADMIN_COMMAND_ACTIONS, ADMIN_NAVIGATION } from "~/src/data/navigation"

import { type RecentCommand, recentCommandsFrom, storedRecentCommands } from "~/src/lib/recent-commands"
import { subscribeToWebStorage } from "~/src/lib/web-storage"

import { paletteText } from "~/src/presentation/components/custom/command-palette"

interface CommandSearchInput {
  readonly locale: SupportedLocale
  readonly text: string
}

interface CommandSearch {
  readonly icon: LucideIcon
  readonly label: string
  readonly permission: Permission
  readonly query: (input: CommandSearchInput) => UseQueryOptions<readonly SearchHit[], Error, readonly SearchHit[], string[]>
}

export const COMMAND_SEARCHES: readonly CommandSearch[] = [
  {
    icon: UserRound,
    label: "navigation.auth.search.users",
    permission: { user: ["list"] },
    query: ({ text }) => searchUsersQuery({ text }),
  },
  {
    icon: ReceiptText,
    label: "navigation.payments.search.orders",
    permission: { order: ["read"] },
    query: ({ text }) => searchOrdersQuery({ text }),
  },
  { icon: GraduationCap, label: "navigation.courses.search.courses", permission: { course: ["read"] }, query: searchCoursesQuery },
  { icon: BookOpen, label: "navigation.courses.search.lessons", permission: { course: ["read"] }, query: searchLessonsQuery },
]

export interface AdminPaletteItem extends RecentCommand {
  readonly icon: LucideIcon
}

interface AdminPaletteGroup {
  readonly heading: string
  readonly id: string
  readonly items: readonly AdminPaletteItem[]
}

interface AdminPaletteGroups {
  readonly groups: readonly AdminPaletteGroup[]
  readonly isSearching: boolean
}

interface AdminPaletteSearch {
  readonly query: string
  readonly text: string
}

const PAGE_ITEMS = ADMIN_NAVIGATION.flatMap((group) => group.items.map((item) => ({ group: group.key, item })))

const iconOf = ({ group, to }: RecentCommand): LucideIcon =>
  [...PAGE_ITEMS.map(({ item }) => item), ...ADMIN_COMMAND_ACTIONS].find((item) => item.to === to)?.icon ??
  COMMAND_SEARCHES.find((search) => search.label === group)?.icon ??
  History

const useRecordGroups = ({ query, text }: AdminPaletteSearch): AdminPaletteGroups => {
  const t = useTranslations()

  const role = useQuery(getCurrentSessionQuery).data?.user.role
  const searches = COMMAND_SEARCHES.filter((search) => hasPermission({ permission: search.permission, role }))
  const results = useQueries({ queries: searches.map((search) => search.query({ locale: getCurrentLocale(), text })) })
  const isEnabled = text.length >= SEARCH_TEXT_MIN_LENGTH

  const groups = results.flatMap((result, index) =>
    searches.slice(index, index + 1).map((search) => ({
      heading: t(search.label),
      id: search.label,
      items: (result.data ?? []).map((hit) => ({
        detail: hit.detail,
        group: search.label,
        icon: search.icon,
        title: hit.title,
        to: hit.to,
      })),
    })),
  )

  return {
    groups: groups.filter((group) => isEnabled && group.items.length > 0),
    isSearching: query.trim().length >= SEARCH_TEXT_MIN_LENGTH && (text !== query.trim() || results.some((result) => result.isFetching)),
  }
}

export const useAdminPaletteGroups = ({ query, text }: AdminPaletteSearch): AdminPaletteGroups => {
  const t = useTranslations()
  const stored = useSyncExternalStore(subscribeToWebStorage, storedRecentCommands)
  const recent = useMemo(
    () =>
      recentCommandsFrom(stored).map((command) => ({
        detail: command.detail,
        group: command.group,
        icon: iconOf(command),
        title: command.title,
        to: command.to,
      })),
    [stored],
  )

  const canOpen = useCanOpen()

  const { contains } = useFilter({ sensitivity: "base" })
  const { groups: records, isSearching } = useRecordGroups({ query, text })

  const matches = (item: AdminPaletteItem): boolean => contains(paletteText(item), query.trim())
  const pages = PAGE_ITEMS.filter(({ item }) => canOpen(item.to)).map(({ group, item }) => ({
    detail: t(`pages.admin.sidebar.groups.${group}`),
    group: "pages",
    icon: item.icon,
    title: t(item.label),
    to: item.to,
  }))
  const actions = ADMIN_COMMAND_ACTIONS.filter((action) => canOpen(action.to)).map((action) => ({
    detail: "",
    group: "actions",
    icon: action.icon,
    title: t(action.label),
    to: action.to,
  }))
  const groups = [
    {
      heading: t("components.custom.command-palette.groups.recent"),
      id: "recent",
      items: query.trim().length === 0 ? recent.filter((item) => canOpen(item.to)) : [],
    },
    { heading: t("components.custom.command-palette.groups.actions"), id: "actions", items: actions.filter((item) => matches(item)) },
    { heading: t("components.custom.command-palette.groups.pages"), id: "pages", items: pages.filter((item) => matches(item)) },
    ...records,
  ]

  return { groups: groups.filter((group) => group.items.length > 0), isSearching }
}
