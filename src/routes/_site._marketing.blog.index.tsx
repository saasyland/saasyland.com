import type { JSX } from "react"

import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import { Rss } from "lucide-react"
import { createTranslator } from "use-intl"
import { useTranslations } from "use-intl/react"
import { loadBlogIndex } from "virtual:content-indexes"
import * as zod from "zod"

import { blogHighlights, toBlogPostCard, toBlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import { loadNamespace, loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

import { BLOG_ARCHIVE, BLOG_SORT, BLOG_SORTS, BLOG_TAGS } from "~/src/data/blog"

import { blogArchivePage, blogArchivePageCount, blogArchiveSequence } from "~/src/lib/blog/blog-archive"
import { buildBlogStructuredData } from "~/src/lib/blog/blog-seo"
import { searchChoice, searchParam, searchText } from "~/src/lib/http/search-params"
import { blogFeedPath } from "~/src/lib/seo/feed"
import { buildPageHead } from "~/src/lib/seo/seo"

import { BlogIndexPending } from "~/src/presentation/components/custom/blog/blog-index-pending"
import { BlogIndexPosts } from "~/src/presentation/components/custom/blog/blog-index-posts"
import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

import type blogMessages from "~/messages/en-US/pages.blog.json"
import { ROUTES } from "~/src/routes"

const BlogIndexPage = (): JSX.Element => {
  const t = useTranslations("pages.blog")

  const { locale, metadata, posts } = Route.useLoaderData()

  const structuredData = buildBlogStructuredData({
    description: metadata.description,
    listed: blogArchivePage({ posts, page: BLOG_ARCHIVE.FIRST_PAGE }),
    locale,
    offset: 0,
    pathname: ROUTES.BLOG.INDEX,
    posts,
    title: metadata.title,
    total: posts.length,
  })

  return (
    <ContentPage lead={t("index.description")} title={t("index.title")}>
      <StructuredData data={structuredData} />
      <a
        className="mt-6 inline-flex items-center gap-2 rounded-sm py-1.5 text-label text-muted-foreground uppercase transition-colors duration-200 ease-exp hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        href={blogFeedPath(locale)}
        type={CONTENT_TYPE.RSS}
      >
        <Rss aria-hidden className="size-3.5" strokeWidth={1.75} />
        {t("index.feed")}
      </a>

      <BlogIndexPosts />
    </ContentPage>
  )
}

const NAMESPACE = "pages.blog"

const SEARCH_DEFAULTS = { sort: BLOG_SORT.NEWEST } as const

const LOADED_PAGES = zod
  .number()
  .int()
  .min(BLOG_ARCHIVE.FIRST_PAGE + 1)

const TOPIC = zod.enum(BLOG_TAGS)

export const Route = createFileRoute("/_site/_marketing/blog/")({
  validateSearch: zod.object({
    page: searchParam(LOADED_PAGES),
    q: searchText(),
    sort: searchChoice({ choices: BLOG_SORTS, fallback: SEARCH_DEFAULTS.sort }),
    tag: searchParam(TOPIC),
  }),
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  component: BlogIndexPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata, messages, index] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      loadNamespace<typeof blogMessages>({ locale, namespace: NAMESPACE }),
      loadBlogIndex(locale),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])
    const t = createTranslator({
      locale,
      messages: { pages: { blog: messages } },
      namespace: "pages.blog.index",
    })
    const { featured, latest, updated } = blogHighlights(index)
    const summarize = (posts: typeof index) => posts.map((post) => toBlogPostSummary({ locale, post }))

    return {
      featured: featured.map((post) => toBlogPostCard({ locale, post })),
      latest: summarize(latest),
      locale,
      metadata,
      metaTitle: t("metaTitle"),
      pages: blogArchivePageCount(index.length),
      posts: summarize(index),
      updated: summarize(updated),
    }
  },

  head: ({ loaderData }) => {
    if (loaderData) {
      const { locale, metaTitle, metadata, pages } = loaderData

      return buildPageHead({
        description: metadata.description,
        locale,
        pathname: ROUTES.BLOG.INDEX,
        sequence: blogArchiveSequence({ page: BLOG_ARCHIVE.FIRST_PAGE, pages }),
        title: metaTitle,
      })
    }

    return buildPageHead({ pathname: ROUTES.BLOG.INDEX })
  },

  pendingComponent: BlogIndexPending,
  staticData: { namespaces: [NAMESPACE] },
})
