import { queryOptions } from "@tanstack/react-query"
import { loadBlogIndex } from "virtual:content-indexes"

import { blogNotes, toBlogPostCard, toBlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"
import type { Blog } from "~/src/modules/_core/types/blog"

export const loadLandingNotes = async (locale: I18n["locale"]): Promise<Blog["landingNotes"]> => {
  const { latest, lead } = blogNotes(await loadBlogIndex(locale))

  return { latest: latest.map((post) => toBlogPostSummary({ locale, post })), lead: lead && toBlogPostCard({ locale, post: lead }) }
}

export const landingNotesQuery = (locale: I18n["locale"]) =>
  queryOptions({
    meta: { public: true },
    queryFn: () => loadLandingNotes(locale),
    queryKey: [...BLOG.QUERY_KEYS.NOTES, locale],
    staleTime: Infinity,
  })
