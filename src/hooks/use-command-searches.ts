import { type UseQueryOptions, useQueries } from "@tanstack/react-query"
import { BookOpen, GraduationCap, type LucideIcon, ReceiptText, UserRound } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { SEARCH_TEXT_MIN_LENGTH } from "~/src/modules/_core/constants/search"
import type { SearchHit } from "~/src/modules/_core/utils/search"
import { searchCoursesQuery } from "~/src/modules/course/use-cases/search-courses"
import { searchLessonsQuery } from "~/src/modules/lesson/use-cases/search-lessons"
import { searchOrdersQuery } from "~/src/modules/order/use-cases/search-orders"
import { searchUsersQuery } from "~/src/modules/user/use-cases/search-users"

import { useRole } from "~/src/hooks/use-role"

import type { RecentCommand } from "~/src/lib/navigation/recent-commands"

export interface CommandSearchInput {
  readonly locale: SupportedLocale
  readonly text: string
}

export interface CommandSearch {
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

export interface AdminPaletteGroups {
  readonly groups: readonly AdminPaletteGroup[]
  readonly isSearching: boolean
}

export interface AdminPaletteSearch {
  readonly query: string
  readonly text: string
}

export const useCommandSearches = ({ query, text }: AdminPaletteSearch): AdminPaletteGroups => {
  const t = useTranslations()
  const role = useRole()

  const groupQuery = (search: CommandSearch) => ({
    ...search.query({ locale: getCurrentLocale(), text }),

    select: (hits: readonly SearchHit[]): AdminPaletteGroup => ({
      heading: t(search.label),
      id: search.label,
      items: hits.map(({ detail, title, to }) => ({ detail, group: search.label, icon: search.icon, title, to })),
    }),
  })
  const results = useQueries({
    queries: COMMAND_SEARCHES.filter(({ permission }) => hasPermission({ permission, role })).map((search) => groupQuery(search)),
  })

  return {
    groups: text.length >= SEARCH_TEXT_MIN_LENGTH ? results.flatMap(({ data }) => (data ? [data] : [])) : [],
    isSearching: query.length >= SEARCH_TEXT_MIN_LENGTH && (text !== query || results.some(({ isFetching }) => isFetching)),
  }
}
