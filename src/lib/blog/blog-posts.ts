import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { loadBlogIndex } from "virtual:content-indexes"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { HTTP } from "~/src/modules/_core/constants/http"
import type { Blog } from "~/src/modules/_core/types/blog"
import { blogZodSchemas } from "~/src/modules/_core/zod/blog"

import { formatPostText } from "~/src/lib/blog/post-text"

import { ROUTES } from "~/src/routes"

const POST_PATH_PREFIX = `${ROUTES.BLOG.INDEX}/`

interface Translation {
  readonly locale: I18n["locale"]
  readonly post: Fumadocs["blogPost"]
  readonly slug: string
}

const translationsOf = async (locale: I18n["locale"]): Promise<Translation[]> => {
  const posts = await loadBlogIndex(locale)

  return posts
    .map((post) => ({ locale, post, slug: post.url.slice(POST_PATH_PREFIX.length) }))
    .filter(({ post, slug }) => post.path === `${slug}.${locale}${FUMADOCS.MDX_EXTENSION}`)
}

const firstRow = ({ post, slug }: Pick<Translation, "post" | "slug">): Blog["postRow"] => {
  const date = blogZodSchemas.postDate.parse(post.date)

  return {
    date,
    id: slug,
    locales: [],
    title: {},
    updated: blogZodSchemas.postDate.refine((updated) => updated.getTime() > date.getTime()).safeParse(post.updated).data,
  }
}

const readBlogPosts = async (): Promise<Blog["postRow"][]> => {
  const locales = await Promise.all(I18N.SUPPORTED_LOCALES.map((locale) => translationsOf(locale)))
  const rows = new Map<string, Blog["postRow"]>()

  for (const { locale, post, slug } of locales.flat()) {
    const row = rows.get(slug) ?? firstRow({ post, slug })
    rows.set(slug, {
      ...row,
      locales: [...row.locales, locale],
      title: { ...row.title, [locale]: formatPostText({ locale, text: post.title }) },
    })
  }

  return [...rows.values()].toSorted((first, second) => second.date.getTime() - first.date.getTime())
}

export const getBlogPosts = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ blog: ["read"] })])
  .handler(() => readBlogPosts())

export const blogPostsQuery = queryOptions({
  queryFn: () => getBlogPosts(),
  queryKey: BLOG.QUERY_KEYS.POSTS,
})
