import { useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { useBlogPosts } from "~/src/hooks/use-blog-posts"
import { useBlogView } from "~/src/hooks/use-blog-view"

import { filterBlogPosts, sortBlogPosts } from "~/src/lib/blog-archive"

interface BlogMatches {
  readonly isFiltered: boolean
  readonly matches: readonly BlogPostSummary[]
}

export const useBlogMatches = (query: string): BlogMatches => {
  const t = useTranslations("pages.blog")

  const posts = useBlogPosts()

  const { sort, tag } = useBlogView().view

  return {
    isFiltered: query.trim().length > 0 || tag !== undefined,
    matches: sortBlogPosts({
      posts: filterBlogPosts({ label: (postTag) => t(`tags.${postTag}`), locale: getCurrentLocale(), posts, query, tag }),
      sort,
    }),
  }
}
