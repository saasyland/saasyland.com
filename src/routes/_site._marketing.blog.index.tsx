import type { JSX } from "react"

import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import { Rss } from "lucide-react"
import { createTranslator } from "use-intl"
import { useTranslations } from "use-intl/react"
import { loadBlogIndex } from "virtual:content-indexes"
import * as zod from "zod"

import { MotionProvider } from "~/src/providers/motion-provider"

import { blogHighlights, toBlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import { loadNamespace, loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

import { BLOG_ARCHIVE, BLOG_SORT, BLOG_SORTS, BLOG_TAGS } from "~/src/data/blog"

import { blogArchivePage, blogArchivePageCount, blogArchiveSequence } from "~/src/lib/blog-archive"
import { buildBlogStructuredDataHtml } from "~/src/lib/blog-seo"
import { blogFeedPath } from "~/src/lib/feed"
import { searchChoice, searchParam, searchText } from "~/src/lib/search-params"
import { buildPageHead } from "~/src/lib/seo"

import { BlogIndexPending } from "~/src/presentation/components/custom/blog/blog-pending"
import { FeaturedPosts } from "~/src/presentation/components/custom/blog/featured-posts"
import { PostArchive } from "~/src/presentation/components/custom/blog/post-archive"
import { PostFinderLayout } from "~/src/presentation/components/custom/blog/post-finder"
import { RecentPosts } from "~/src/presentation/components/custom/blog/recent-posts"
import { ContentPage } from "~/src/presentation/components/custom/content-page"
import { StructuredData } from "~/src/presentation/components/custom/structured-data"

import { ROUTES } from "~/src/routes"

const BlogIndexPage = (): JSX.Element => {
  const t = useTranslations("pages.blog")

  const { locale, metadata, posts } = Route.useLoaderData()

  const structuredDataHtml = buildBlogStructuredDataHtml({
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
      <StructuredData html={structuredDataHtml} />
      <a
        className="mt-6 inline-flex items-center gap-2 rounded-sm py-1.5 text-label text-muted-foreground uppercase transition-colors duration-200 ease-exp hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        href={blogFeedPath(locale)}
        type={CONTENT_TYPE.RSS}
      >
        <Rss aria-hidden className="size-3.5" strokeWidth={1.75} />
        {t("index.feed")}
      </a>

      {posts.length === 0 && (
        <p className="mt-10 border-y border-border py-10 text-body text-muted-foreground md:mt-14">{t("index.empty")}</p>
      )}

      {posts.length > 0 && (
        <PostFinderLayout locale={locale} posts={posts}>
          <div className="flex flex-col gap-20 md:gap-28">
            <FeaturedPosts />
            <RecentPosts />
            <MotionProvider>
              <PostArchive />
            </MotionProvider>
          </div>
        </PostFinderLayout>
      )}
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

const indexMessagesSchema = zod.object({ index: zod.object({ metaTitle: zod.string() }) })

export const Route = createFileRoute("/_site/_marketing/blog/")({
  validateSearch: zod.object({
    page: searchParam(LOADED_PAGES),
    q: searchText(),
    sort: searchChoice({ choices: BLOG_SORTS, fallback: SEARCH_DEFAULTS.sort }),
    tag: searchParam(TOPIC),
  }),
  component: BlogIndexPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata, messages, index] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      loadNamespace({ locale, namespace: NAMESPACE }),
      loadBlogIndex(locale),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])
    const t = createTranslator({
      locale,
      messages: { pages: { blog: indexMessagesSchema.parse(messages) } },
      namespace: "pages.blog.index",
    })
    const { featured, latest, updated } = blogHighlights(index)
    const summarize = (posts: typeof index) => posts.map((post) => toBlogPostSummary({ locale, post }))

    return {
      featured: summarize(featured),
      latest: summarize(latest),
      locale,
      metadata,
      metaTitle: t("metaTitle"),
      pages: blogArchivePageCount(index.length),
      posts: summarize(index),
      updated: summarize(updated),
    }
  },

  head: ({ loaderData }) =>
    buildPageHead({
      description: loaderData?.metadata.description,
      locale: loaderData?.locale,
      pathname: ROUTES.BLOG.INDEX,
      sequence: blogArchiveSequence({ page: BLOG_ARCHIVE.FIRST_PAGE, pages: loaderData?.pages ?? BLOG_ARCHIVE.FIRST_PAGE }),
      title: loaderData?.metaTitle,
    }),

  pendingComponent: BlogIndexPending,
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  staticData: { namespaces: [NAMESPACE] },
})
