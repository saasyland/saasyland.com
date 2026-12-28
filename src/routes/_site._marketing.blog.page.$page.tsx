import type { JSX } from "react"

import { createFileRoute, notFound } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"
import { loadBlogIndex } from "virtual:content-indexes"

import { MotionProvider } from "~/src/providers/motion-provider"

import { toBlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

import { blogArchivePage, blogArchivePageCount, blogArchiveSequence } from "~/src/lib/blog/blog-archive"
import { pageHead } from "~/src/lib/seo/page-head"

import { BlogArchivePending } from "~/src/presentation/components/custom/blog/blog-archive-pending"
import { BlogArchiveStructuredData } from "~/src/presentation/components/custom/blog/blog-archive-structured-data"
import { PostFinderLayout } from "~/src/presentation/components/custom/blog/post-finder-layout"
import { PostPagination } from "~/src/presentation/components/custom/blog/post-pagination"
import { PostRow } from "~/src/presentation/components/custom/blog/post-row"
import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

const BlogArchivePage = (): JSX.Element => {
  const t = useTranslations("pages.blog")

  const { listed, page, pages, posts } = Route.useLoaderData()

  return (
    <ContentPage lead={t("archive.pageLead", { page, pages, total: posts.length })} title={t("archive.pageHeading", { page })}>
      <BlogArchiveStructuredData />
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

export const Route = createFileRoute("/_site/_marketing/blog/page/$page")({
  component: BlogArchivePage,

  loader: async ({ params }) => {
    const locale = getCurrentLocale()
    const index = await loadBlogIndex(locale)
    const requested = fieldsZodSchemas.laterPage.safeParse(params.page)
    const pages = blogArchivePageCount(index.length)

    if (requested.success && requested.data <= pages) {
      const page = requested.data
      const posts = index.map((post) => toBlogPostSummary({ locale, post }))

      return {
        listed: blogArchivePage({ page, posts }),
        metadata: { sequence: blogArchiveSequence({ page, pages }), values: { page, pages, total: posts.length } },
        page,
        pages,
        posts,
      }
    }

    throw notFound()
  },

  head: pageHead,
  pendingComponent: BlogArchivePending,
  staticData: { namespace: NAMESPACES.PAGES.BLOG_ARCHIVE },
})
