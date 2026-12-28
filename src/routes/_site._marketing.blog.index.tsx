import type { JSX } from "react"

import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import { Rss } from "lucide-react"
import { useTranslations } from "use-intl/react"
import { loadBlogIndex } from "virtual:content-indexes"
import * as zod from "zod"

import { blogHighlights, toBlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { HTTP } from "~/src/modules/_core/constants/http"
import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"

import { blogArchivePageCount, blogArchiveSequence } from "~/src/lib/blog/blog-archive"
import { blogFeedPath } from "~/src/lib/seo/feed"
import { pageHead } from "~/src/lib/seo/page-head"

import { BlogIndexPending } from "~/src/presentation/components/custom/blog/blog-index-pending"
import { BlogIndexPosts } from "~/src/presentation/components/custom/blog/blog-index-posts"
import { BlogStructuredData } from "~/src/presentation/components/custom/blog/blog-structured-data"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

const BlogIndexPage = (): JSX.Element => {
  const t = useTranslations("pages.blog")

  return (
    <ContentPage lead={t("index.description")} title={t("index.title")}>
      <BlogStructuredData />
      <a
        className="mt-6 inline-flex items-center gap-2 rounded-sm py-1.5 text-label text-muted-foreground uppercase transition-colors duration-200 ease-exp hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        href={blogFeedPath(getCurrentLocale())}
        type={HTTP.CONTENT_TYPE.RSS}
      >
        <Rss aria-hidden className="size-3.5" strokeWidth={1.75} />
        {t("index.feed")}
      </a>

      <BlogIndexPosts />
    </ContentPage>
  )
}

const SEARCH_DEFAULTS = { sort: BLOG.SORT.NEWEST } as const

export const Route = createFileRoute("/_site/_marketing/blog/")({
  validateSearch: zod.object({
    page: searchParamsZodSchemas.number({ min: BLOG.ARCHIVE.FIRST_PAGE + 1 }),
    q: searchParamsZodSchemas.text(),
    sort: searchParamsZodSchemas.choice({ choices: BLOG.SORTS, fallback: SEARCH_DEFAULTS.sort }),
    tag: searchParamsZodSchemas.option(BLOG.TAGS),
  }),
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  component: BlogIndexPage,

  loader: async () => {
    const locale = getCurrentLocale()
    const posts = await loadBlogIndex(locale)
    const pages = blogArchivePageCount(posts.length)

    return {
      ...blogHighlights({ locale, posts }),
      metadata: { sequence: blogArchiveSequence({ page: BLOG.ARCHIVE.FIRST_PAGE, pages }) },
      posts: posts.map((post) => toBlogPostSummary({ locale, post })),
    }
  },

  head: pageHead,
  pendingComponent: BlogIndexPending,
  staticData: { namespace: NAMESPACES.PAGES.BLOG },
})
