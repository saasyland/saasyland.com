import { useQueries } from "@tanstack/react-query"
import { BookOpen, GraduationCap, ReceiptText, UserRound } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { SEARCH } from "~/src/modules/_core/constants/search"
import type { CommandPalette } from "~/src/modules/_core/types/command-palette"
import type { Search } from "~/src/modules/_core/types/search"
import { searchCoursesQuery } from "~/src/modules/course/use-cases/search-courses"
import { searchLessonsQuery } from "~/src/modules/lesson/use-cases/search-lessons"
import { searchOrdersQuery } from "~/src/modules/order/use-cases/search-orders"
import { searchUsersQuery } from "~/src/modules/user/use-cases/search-users"

import { usePermission } from "~/src/hooks/auth/use-permission"

export const COMMAND_SEARCHES: readonly CommandPalette["search"][] = [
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

export const useCommandSearches = ({ query, text }: CommandPalette["adminSearch"]): CommandPalette["adminGroups"] => {
  const t = useTranslations()
  const can = usePermission()

  const groupQuery = (search: CommandPalette["search"]) => ({
    ...search.query({ locale: getCurrentLocale(), text }),

    select: (hits: readonly Search["hit"][]): CommandPalette["adminPaletteGroup"] => ({
      heading: t(search.label),
      id: search.label,
      items: hits.map(({ detail, title, to }) => ({ detail, group: search.label, icon: search.icon, title, to })),
    }),
  })
  const results = useQueries({
    queries: COMMAND_SEARCHES.filter(({ permission }) => can(permission)).map((search) => groupQuery(search)),
  })

  return {
    groups: text.length >= SEARCH.TEXT_MIN_LENGTH ? results.flatMap(({ data }) => (data ? [data] : [])) : [],
    isSearching: query.length >= SEARCH.TEXT_MIN_LENGTH && (text !== query || results.some(({ isFetching }) => isFetching)),
  }
}
