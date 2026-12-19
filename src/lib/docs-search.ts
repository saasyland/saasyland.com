import type { SortedResult } from "fumadocs-core/search"
import { SEARCH_INDEXES } from "virtual:docs-search"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

export const searchDocs = async (query: string): Promise<SortedResult[]> => {
  const { staticClient } = await import("fumadocs-core/search/client/orama-static")

  return staticClient({ from: SEARCH_INDEXES[getCurrentLocale()] }).search(query)
}
