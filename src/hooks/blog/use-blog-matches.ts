import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { useBlogPosts } from "~/src/hooks/blog/use-blog-posts"
import { useBlogView } from "~/src/hooks/blog/use-blog-view"

import { filterBlogPosts, sortBlogPosts } from "~/src/lib/blog/blog-archive"

export const useBlogMatches = (query = "") => {
  const t = useTranslations("pages.blog")

  const posts = useBlogPosts()

  const { sort, tag } = useBlogView().filters

  return {
    isFiltered: Boolean(query.trim()) || Boolean(tag),
    matches: sortBlogPosts({
      posts: filterBlogPosts({ label: (postTag) => t(`tags.${postTag}`), locale: getCurrentLocale(), posts, query, tag }),
      sort,
    }),
  }
}
