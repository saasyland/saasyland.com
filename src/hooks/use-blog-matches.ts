import { useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { useBlogPosts } from "~/src/hooks/use-blog-posts"
import { useBlogView } from "~/src/hooks/use-blog-view"

import { filterBlogPosts, sortBlogPosts } from "~/src/lib/blog/blog-archive"

interface BlogMatches {
  readonly isFiltered: boolean
  readonly matches: readonly BlogPostSummary[]
}

export const useBlogMatches = (query = ""): BlogMatches => {
  const t = useTranslations("pages.blog")

  const posts = useBlogPosts()

  const { sort, tag } = useBlogView().filters

  return {
    isFiltered: query.trim() !== "" || Boolean(tag),
    matches: sortBlogPosts({
      posts: filterBlogPosts({ label: (postTag) => t(`tags.${postTag}`), locale: getCurrentLocale(), posts, query, tag }),
      sort,
    }),
  }
}
