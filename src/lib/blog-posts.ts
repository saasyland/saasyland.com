import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { loadBlogIndex } from "virtual:content-indexes"
import * as zod from "zod"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import type { BlogPost } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"

import { formatPostText } from "~/src/lib/post-text"

import { ROUTES } from "~/src/routes"

const MDX_EXTENSION = ".mdx"

const POST_PATH_PREFIX = `${ROUTES.BLOG.INDEX}/`

const postDateSchema = zod.coerce.date()

export interface BlogPostRow {
  readonly date: Date
  readonly id: string
  readonly locales: readonly SupportedLocale[]
  readonly title: LocalizedText
  readonly updated: Date | undefined
}

interface Translation {
  readonly locale: SupportedLocale
  readonly post: BlogPost
  readonly slug: string
}

const translationsOf = async (locale: SupportedLocale): Promise<Translation[]> => {
  const posts = await loadBlogIndex(locale)

  return posts
    .map((post) => ({ locale, post, slug: post.url.slice(POST_PATH_PREFIX.length) }))
    .filter(({ post, slug }) => post.path === `${slug}.${locale}${MDX_EXTENSION}`)
}

const firstRow = ({ post, slug }: Pick<Translation, "post" | "slug">): BlogPostRow => {
  const date = postDateSchema.parse(post.date)

  return {
    date,
    id: slug,
    locales: [],
    title: {},
    updated: postDateSchema.refine((updated) => updated.getTime() > date.getTime()).safeParse(post.updated).data,
  }
}

const readBlogPosts = async (): Promise<BlogPostRow[]> => {
  const locales = await Promise.all(I18N.SUPPORTED_LOCALES.map((locale) => translationsOf(locale)))
  const rows = new Map<string, BlogPostRow>()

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

export const getBlogPosts = createServerFn({ method: "GET" })
  .middleware([authorized({ blog: ["read"] })])
  .handler(() => readBlogPosts())

export const blogPostsQuery = queryOptions({
  queryFn: ({ signal }) => getBlogPosts({ signal }),
  queryKey: ["blog", "getBlogPosts"],
})
