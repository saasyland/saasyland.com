import type { SortedResult } from "fumadocs-core/search"
import { SEARCH_INDEXES } from "virtual:docs-search"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { loadOnce } from "~/src/lib/load-once"
import type { SearchIndex } from "~/src/lib/search-index"

const indexes = new Map<string, Promise<SearchIndex>>()

export const searchDocs = async (query: string): Promise<SortedResult[]> => {
  const { openSearchIndex, searchIndex } = await import("~/src/lib/search-index")
  const url = SEARCH_INDEXES[getCurrentLocale()]

  const index = await loadOnce({
    cache: indexes,

    load: async () => {
      const response = await fetch(url)

      if (!response.ok) {
        throw new Error(`The docs search index ${url} answered ${String(response.status)}`)
      }

      return openSearchIndex(await response.json())
    },

    name: url,
  })

  return searchIndex({ index, query })
}
