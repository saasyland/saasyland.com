import type { SortedResult } from "fumadocs-core/search"
import { SEARCH_INDEXES } from "virtual:docs-search"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { loadOnce } from "~/src/lib/docs/load-once"
import { attemptAsync } from "~/src/lib/errors/result"

type SearchPages = (query: string) => Promise<SortedResult[]>

const searches = new Map<string, Promise<SearchPages>>()

const downloadSearch = async (url: string): Promise<SearchPages> => {
  const [{ openSearchIndex, searchIndex }, response] = await Promise.all([
    import("~/src/integrations/fumadocs/fumadocs.search-index"),
    fetch(url),
  ])

  if (response.ok) {
    const index = openSearchIndex(await response.json())

    return (query) => searchIndex({ index, query })
  }

  throw new Error(`The docs search index ${url} answered ${response.status}`)
}

export const searchDocs = async (query: string): Promise<SortedResult[]> => {
  const url = SEARCH_INDEXES[getCurrentLocale()]
  const search = await attemptAsync(() => loadOnce({ cache: searches, load: () => downloadSearch(url), name: url }))

  if (search.ok) {
    return search.value(query)
  }

  searches.delete(url)
  throw search.error
}
