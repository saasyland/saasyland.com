import { queryOptions } from "@tanstack/react-query"
import { loadBlogIndex } from "virtual:content-indexes"

import {
  type BlogPostCard,
  type BlogPostSummary,
  blogNotes,
  toBlogPostCard,
  toBlogPostSummary,
} from "~/src/integrations/fumadocs/fumadocs.blog"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

export interface LandingNotes {
  readonly latest: BlogPostSummary[]
  readonly lead: BlogPostCard | undefined
}

export const loadLandingNotes = async (locale: SupportedLocale): Promise<LandingNotes> => {
  const { latest, lead } = blogNotes(await loadBlogIndex(locale))

  return { latest: latest.map((post) => toBlogPostSummary({ locale, post })), lead: lead && toBlogPostCard({ locale, post: lead }) }
}

export const landingNotesQuery = (locale: SupportedLocale) =>
  queryOptions({
    meta: { public: true },
    queryFn: () => loadLandingNotes(locale),
    queryKey: ["blog", "notes", locale],
    staleTime: Infinity,
  })
