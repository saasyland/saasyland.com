import type { UseQueryOptions } from "@tanstack/react-query"
import type { LucideIcon } from "lucide-react"

import type { Auth } from "~/src/integrations/better-auth/auth.types"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { Search } from "~/src/modules/_core/types/search"

export interface CommandPalette {
  adminGroups: {
    readonly groups: readonly CommandPalette["adminPaletteGroup"][]
    readonly isSearching: boolean
  }
  adminItem: CommandPalette["recentCommand"] & {
    readonly icon: LucideIcon
  }
  adminPaletteGroup: {
    readonly heading: string
    readonly id: string
    readonly items: readonly CommandPalette["adminItem"][]
  }
  adminSearch: {
    readonly query: string
    readonly text: string
  }
  entry: {
    readonly detail: string
    readonly icon: LucideIcon
    readonly title: string
  }
  recentCommand: {
    readonly detail: string
    readonly group: string
    readonly title: string
    readonly to: string
  }
  search: {
    readonly icon: LucideIcon
    readonly label: string
    readonly permission: Auth["permission"]
    readonly query: (input: {
      readonly locale: I18n["locale"]
      readonly text: string
    }) => UseQueryOptions<readonly Search["hit"][], Error, readonly Search["hit"][], string[]>
  }
}
