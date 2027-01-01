import { queryOptions } from "@tanstack/react-query"
import { loadBlogIndex } from "virtual:content-indexes"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"
import type { Blog } from "~/src/modules/_core/types/blog"

import { formatPostText } from "~/src/lib/blog/post-text"

export const loadComparedPosts = async (locale: I18n["locale"]): Promise<Blog["comparedPost"][]> => {
  const posts = await loadBlogIndex(locale)

  return posts
    .filter(({ tags }) => tags.includes(BLOG.TAG.COMPARISON))
    .map(({ metaTitle, tags, title, url }) => ({
      group: tags.includes(BLOG.TAG.BOILERPLATE) ? BLOG.COMPARISON_GROUP.KITS : BLOG.COMPARISON_GROUP.STACK,
      title: formatPostText({ locale, text: metaTitle ?? title }),
      url,
    }))
}

export const comparedPostsQuery = (locale: I18n["locale"]) =>
  queryOptions({
    meta: { public: true },
    queryFn: () => loadComparedPosts(locale),
    queryKey: [...BLOG.QUERY_KEYS.COMPARED, locale],
    staleTime: Infinity,
  })
