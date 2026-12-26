import type { JSX } from "react"

import { createFileRoute, isNotFound, notFound } from "@tanstack/react-router"
import { createTranslator } from "use-intl"
import { useTranslations } from "use-intl/react"
import { loadBlogIndex } from "virtual:content-indexes"

import { MotionProvider } from "~/src/providers/motion-provider"

import { toBlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import { loadNamespace, loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { BLOG_ARCHIVE } from "~/src/data/blog"

import { blogArchivePage, blogArchivePageCount, blogArchivePath, blogArchiveSequence } from "~/src/lib/blog/blog-archive"
import { buildBlogArchiveStructuredData } from "~/src/lib/blog/blog-seo"
import { notFoundHead } from "~/src/lib/seo/not-found"
import { buildPageHead } from "~/src/lib/seo/seo"

import { BlogArchivePending } from "~/src/presentation/components/custom/blog/blog-archive-pending"
import { PostFinderLayout } from "~/src/presentation/components/custom/blog/post-finder-layout"
import { PostPagination } from "~/src/presentation/components/custom/blog/post-pagination"
import { PostRow } from "~/src/presentation/components/custom/blog/post-row"
import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"
import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

import type blogMessages from "~/messages/en-US/pages.blog.json"

const BlogArchivePage = (): JSX.Element => {
  const t = useTranslations("pages.blog")

  const { blogTitle, listed, locale, metadata, offset, page, pages, total } = Route.useLoaderData()

  const structuredData = buildBlogArchiveStructuredData({
    blogTitle,
    description: metadata.description,
    listed,
    locale,
    offset,
    pathname: blogArchivePath(page),
    title: metadata.title,
    total,
  })

  return (
    <ContentPage lead={t("archive.pageLead", { page, pages, total })} title={t("archive.pageHeading", { page })}>
      <StructuredData data={structuredData} />
      <PostFinderLayout>
        <section aria-labelledby="archive-posts">
          <h2 className="sr-only" id="archive-posts">
            {t("archive.title")}
          </h2>
          <MotionProvider>
            <HighlightGroup className="-mx-4 divide-y divide-border border-y border-border md:-mx-6" name="blog-highlight">
              {listed.map((post) => (
                <PostRow key={post.url} post={post} />
              ))}
            </HighlightGroup>
          </MotionProvider>
        </section>
        <PostPagination />
      </PostFinderLayout>
    </ContentPage>
  )
}

const NAMESPACE = "pages.blog"

const PAGE_NUMBER = /^[1-9]\d*$/u

export const Route = createFileRoute("/_site/_marketing/blog/page/$page")({
  component: BlogArchivePage,

  loader: async ({ context, params }) => {
    const locale = getCurrentLocale()
    const [metadata, messages, index] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      loadNamespace<typeof blogMessages>({ locale, namespace: NAMESPACE }),
      loadBlogIndex(locale),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])
    const page = Number(params.page)
    const pages = blogArchivePageCount(index.length)

    if (!PAGE_NUMBER.test(params.page) || page <= BLOG_ARCHIVE.FIRST_PAGE || page > pages) {
      throw notFound()
    }

    const t = createTranslator({
      locale,
      messages: { pages: { blog: messages } },
      namespace: "pages.blog.archive",
    })

    const posts = index.map((post) => toBlogPostSummary({ locale, post }))

    return {
      blogTitle: metadata.title,
      listed: blogArchivePage({ posts, page }),
      locale,
      metadata: {
        description: t("pageDescription", { page, pages, total: index.length }),
        title: t("pageTitle", { page }),
      },
      offset: (page - BLOG_ARCHIVE.FIRST_PAGE) * BLOG_ARCHIVE.PAGE_SIZE,
      page,
      pages,
      posts,
      total: index.length,
    }
  },

  head: async ({ loaderData, match }) => {
    if (isNotFound(match.error) || !loaderData) {
      return notFoundHead(getCurrentLocale())
    }

    return buildPageHead({
      ...loaderData.metadata,
      locale: loaderData.locale,
      pathname: blogArchivePath(loaderData.page),
      sequence: blogArchiveSequence(loaderData),
    })
  },

  pendingComponent: BlogArchivePending,
  staticData: { namespaces: [NAMESPACE] },
})
