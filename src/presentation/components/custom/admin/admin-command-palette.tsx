import { type JSX, useEffect, useState } from "react"

import { queryOptions, useQueries, useQuery } from "@tanstack/react-query"
import { type RegisteredRouter, useRouter } from "@tanstack/react-router"
import { BookOpen, GraduationCap, History, type LucideIcon, ReceiptText, UserRound } from "lucide-react"
import { Autocomplete, useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"
import * as zod from "zod"

import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { SEARCH_TEXT_MIN_LENGTH, type SearchHit } from "~/src/modules/_core/utils/search"
import { searchCoursesQuery } from "~/src/modules/course/use-cases/search-courses"
import { searchLessonsQuery } from "~/src/modules/lesson/use-cases/search-lessons"
import { searchOrdersQuery } from "~/src/modules/order/use-cases/search-orders"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { searchUsersQuery } from "~/src/modules/user/use-cases/search-users"

import { useCanOpen } from "~/src/hooks/use-permissions"

import { ADMIN_COMMAND_ACTIONS, ADMIN_NAVIGATION } from "~/src/data/navigation"

import { WEB_STORAGE, withWebStorage } from "~/src/lib/web-storage"

import { CommandGroup } from "~/src/presentation/components/shadcn/command"

import {
  CommandPalette,
  PaletteItem,
  PaletteList,
  PaletteSearch,
  paletteText,
  usePaletteNavigation,
} from "~/src/presentation/components/custom/command-palette"

export const COMMAND_SEARCH_DEBOUNCE_MS = 200
const RECENT_LIMIT = 5
const RECENT_STORAGE_KEY = "admin-command-palette-recent"

interface CommandSearchInput {
  readonly locale: SupportedLocale
  readonly text: string
}

interface PaletteHit {
  readonly detail: string
  readonly id: string
  readonly title: string
  readonly to: string
}

interface CommandSearch {
  readonly icon: LucideIcon
  readonly label: string
  readonly permission: Permission
  readonly query: (input: CommandSearchInput, router: RegisteredRouter) => object
}

const paletteHit = ({ detail, id, title }: SearchHit<unknown>, to: string): PaletteHit => ({ detail, id, title, to })

export const COMMAND_SEARCHES = [
  {
    icon: UserRound,
    label: "navigation.auth.search.users",
    permission: { user: ["list"] },
    query: ({ text }, { buildLocation }) =>
      queryOptions({ ...searchUsersQuery({ text }), select: (hits) => hits.map((hit) => paletteHit(hit, buildLocation(hit.link).href)) }),
  },
  {
    icon: ReceiptText,
    label: "navigation.payments.search.orders",
    permission: { order: ["read"] },
    query: ({ text }, { buildLocation }) =>
      queryOptions({ ...searchOrdersQuery({ text }), select: (hits) => hits.map((hit) => paletteHit(hit, buildLocation(hit.link).href)) }),
  },
  {
    icon: GraduationCap,
    label: "navigation.courses.search.courses",
    permission: { course: ["read"] },
    query: (input, { buildLocation }) =>
      queryOptions({ ...searchCoursesQuery(input), select: (hits) => hits.map((hit) => paletteHit(hit, buildLocation(hit.link).href)) }),
  },
  {
    icon: BookOpen,
    label: "navigation.courses.search.lessons",
    permission: { course: ["read"] },
    query: (input, { buildLocation }) =>
      queryOptions({ ...searchLessonsQuery(input), select: (hits) => hits.map((hit) => paletteHit(hit, buildLocation(hit.link).href)) }),
  },
] as const satisfies readonly CommandSearch[]

interface AdminPaletteItem {
  readonly detail: string
  readonly group: string
  readonly icon: LucideIcon
  readonly title: string
  readonly to: string
}

interface PaletteGroup {
  readonly heading: string
  readonly id: string
  readonly items: readonly AdminPaletteItem[]
}

const recentSchema = zod
  .array(zod.object({ detail: zod.string(), group: zod.string(), title: zod.string(), to: zod.string() }))
  .max(RECENT_LIMIT)

const PAGE_ITEMS = ADMIN_NAVIGATION.flatMap((group) => group.items.map((item) => ({ group: group.key, item })))

const iconOf = ({ group, to }: { readonly group: string; readonly to: string }): LucideIcon =>
  [...PAGE_ITEMS.map(({ item }) => item), ...ADMIN_COMMAND_ACTIONS].find((item) => item.to === to)?.icon ??
  COMMAND_SEARCHES.find((search) => search.label === group)?.icon ??
  History

const readRecent = (): readonly AdminPaletteItem[] =>
  withWebStorage(
    WEB_STORAGE.LOCAL,
    (area) => {
      const stored = recentSchema.safeParse(JSON.parse(area.getItem(RECENT_STORAGE_KEY) ?? "[]"))
      return (stored.data ?? []).map((item) => ({
        detail: item.detail,
        group: item.group,
        icon: iconOf(item),
        title: item.title,
        to: item.to,
      }))
    },
    [],
  )

const rememberRecent = ({ detail, group, title, to }: AdminPaletteItem): boolean => {
  const kept = readRecent()
    .filter((item) => item.to !== to)
    .map((item) => ({ detail: item.detail, group: item.group, title: item.title, to: item.to }))
  return withWebStorage(
    WEB_STORAGE.LOCAL,
    (area) => {
      area.setItem(RECENT_STORAGE_KEY, JSON.stringify([{ detail, group, title, to }, ...kept].slice(0, RECENT_LIMIT)))
      return true
    },
    false,
  )
}

const useDebounced = (value: string): string => {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value)
    }, COMMAND_SEARCH_DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
    }
  }, [value])

  return debounced
}

const useRecordGroups = (query: string): { readonly groups: readonly PaletteGroup[]; readonly isSearching: boolean } => {
  const t = useTranslations()
  const text = useDebounced(query.trim())

  const router = useRouter()

  const role = useQuery(getCurrentSessionQuery).data?.user.role
  const searches = COMMAND_SEARCHES.filter((search) => hasPermission({ permission: search.permission, role }))
  const results = useQueries({ queries: searches.map((search) => search.query({ locale: getCurrentLocale(), text }, router)) })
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

const usePaletteGroups = (query: string, recent: readonly AdminPaletteItem[]) => {
  const t = useTranslations()

  const canOpen = useCanOpen()

  const { contains } = useFilter({ sensitivity: "base" })
  const { groups: records, isSearching } = useRecordGroups(query)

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

const PaletteStatus = ({
  count,
  isSearching,
  query,
}: {
  readonly count: number
  readonly isSearching: boolean
  readonly query: string
}) => {
  const t = useTranslations("components.custom.command-palette")

  return (
    <p aria-live="polite" className="sr-only">
      {isSearching && t("searching")}
      {!isSearching && query.trim().length > 0 && t("results", { count })}
    </p>
  )
}

const AdminPaletteContent = ({ onClose }: { readonly onClose: () => void }): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")
  const [query, setQuery] = useState("")
  const [recent] = useState(readRecent)

  const { open, preload } = usePaletteNavigation(onClose)
  const { groups, isSearching } = usePaletteGroups(query, recent)

  return (
    <>
      <Autocomplete onInputChange={setQuery}>
        <PaletteSearch isSearching={isSearching} label={t("admin.placeholder")} />
        <PaletteList emptyHint={t("admin.emptyHint")} isSearching={isSearching} label={t("admin.title")} query={query}>
          {groups.map((group) => (
            <CommandGroup className="p-0 pb-2 last:pb-0" heading={group.heading} id={group.id} key={group.id}>
              {group.items.map((item) => (
                <PaletteItem
                  entry={item}
                  id={`${group.id}:${item.to}`}
                  key={`${group.id}:${item.to}`}
                  onAction={() => {
                    rememberRecent(item)
                    open(item.to)
                  }}
                  onPreload={() => {
                    preload(item.to)
                  }}
                />
              ))}
            </CommandGroup>
          ))}
        </PaletteList>
      </Autocomplete>
      <PaletteStatus count={groups.reduce((total, group) => total + group.items.length, 0)} isSearching={isSearching} query={query} />
    </>
  )
}

export const AdminCommandPalette = (): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")

  return (
    <CommandPalette description={t("description")} title={t("admin.title")}>
      {(onClose) => <AdminPaletteContent onClose={onClose} />}
    </CommandPalette>
  )
}
