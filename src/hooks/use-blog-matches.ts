import { useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { useBlogView } from "~/src/hooks/use-blog-view"

import { filterBlogPosts, sortBlogPosts } from "~/src/lib/blog-archive"

interface BlogMatchesOptions {
  readonly posts: readonly BlogPostSummary[]
  readonly query: string
}

export const useBlogMatches = ({ posts, query }: BlogMatchesOptions) => {
  const t = useTranslations("pages.blog")

  const { sort, tag } = useBlogView().view

  return {
    isFiltered: query.trim().length > 0 || tag !== undefined,
    matches: sortBlogPosts({
      posts: filterBlogPosts({ label: (postTag) => t(`tags.${postTag}`), locale: getCurrentLocale(), posts, query, tag }),
      sort,
    }),
  }
}
