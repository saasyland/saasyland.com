import { queryOptions } from "@tanstack/react-query"
import { loadBlogIndex } from "virtual:content-indexes"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { BLOG_TAG, COMPARISON_GROUP, type ComparisonGroup } from "~/src/data/blog"

import { formatPostText } from "~/src/lib/blog/post-text"

export interface ComparedPost {
  readonly group: ComparisonGroup
  readonly title: string
  readonly url: string
}

export const loadComparedPosts = async (locale: SupportedLocale): Promise<ComparedPost[]> => {
  const posts = await loadBlogIndex(locale)

  return posts
    .filter(({ tags }) => tags.includes(BLOG_TAG.COMPARISON))
    .map(({ metaTitle, tags, title, url }) => ({
      group: tags.includes(BLOG_TAG.BOILERPLATE) ? COMPARISON_GROUP.KITS : COMPARISON_GROUP.STACK,
      title: formatPostText({ locale, text: metaTitle ?? title }),
      url,
    }))
}

export const comparedPostsQuery = (locale: SupportedLocale) =>
  queryOptions({
    meta: { public: true },
    queryFn: () => loadComparedPosts(locale),
    queryKey: ["blog", "compared", locale],
    staleTime: Infinity,
  })
