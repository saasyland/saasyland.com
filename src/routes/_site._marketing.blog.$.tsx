import type { JSX } from "react"

import { createFileRoute, notFound } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"
import { loadBlogIndex } from "virtual:content-indexes"

import { toBlogPostLink, toBlogPostPage } from "~/src/integrations/fumadocs/fumadocs.blog"
import { preloadBlogContent } from "~/src/integrations/fumadocs/fumadocs.blog-content"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { cachedTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { SEO } from "~/src/modules/_core/constants/seo"

import { pageAuthor } from "~/src/lib/blog/blog-seo"
import { formatPostText } from "~/src/lib/blog/post-text"
import { pageHead } from "~/src/lib/seo/page-head"

import { BackToBlogLink } from "~/src/presentation/components/custom/blog/back-to-blog-link"
import { BlogPostPending } from "~/src/presentation/components/custom/blog/blog-post-pending"
import { PostAuthor } from "~/src/presentation/components/custom/blog/post-author"
import { PostBody } from "~/src/presentation/components/custom/blog/post-body"
import { PostCta } from "~/src/presentation/components/custom/blog/post-cta"
import { PostImage } from "~/src/presentation/components/custom/blog/post-image"
import { PostMeta } from "~/src/presentation/components/custom/blog/post-meta"
import { PostRail } from "~/src/presentation/components/custom/blog/post-rail"
import { PostRelated } from "~/src/presentation/components/custom/blog/post-related"
import { PostShare } from "~/src/presentation/components/custom/blog/post-share"
import { PostStructuredData } from "~/src/presentation/components/custom/blog/post-structured-data"
import { PostSummary } from "~/src/presentation/components/custom/blog/post-summary"
import { PostToc } from "~/src/presentation/components/custom/blog/post-toc"
import { InlineTableOfContents } from "~/src/presentation/components/custom/navigation/inline-table-of-contents"

import { ROUTES } from "~/src/routes"

const BlogPostPage = (): JSX.Element => {
  const t = useTranslations("pages.blog")

  const { post } = Route.useLoaderData()

  return (
    <article className="relative">
      {post.tags.map((tag) => (
        <meta content={t(`tags.${tag}`)} key={tag} property="article:tag" />
      ))}
      <PostStructuredData />
      <div className="mx-auto w-full max-w-site px-6 py-section md:px-10 md:py-28">
        <BackToBlogLink />

        <h1 className="mt-8 max-w-[24ch] text-display-gate text-balance text-foreground">{post.title}</h1>
        <PostSummary className="mt-6 max-w-[46ch] text-statement" post={post} />

        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-y border-border py-3">
          <PostMeta />
          <PostShare />
        </div>

        <PostImage />
        <div className="mt-14 grid gap-x-16 lg:grid-cols-[minmax(0,72ch)_1fr] xl:grid-cols-[13rem_minmax(0,1fr)_15rem] xl:gap-x-12">
          <PostRail />
          <div className="min-w-0">
            <div className="mb-10 lg:hidden">
              <InlineTableOfContents items={post.toc}>{t("post.contents")}</InlineTableOfContents>
            </div>
            <PostBody />
            <div className="mt-16 border-y border-border py-4">
              <PostShare />
            </div>
            <PostAuthor />
            <PostCta />
            <PostRelated />
          </div>
          <PostToc />
        </div>
      </div>
    </article>
  )
}

export const Route = createFileRoute("/_site/_marketing/blog/$")({
  component: BlogPostPage,

  loader: async ({ context, params }) => {
    const locale = getCurrentLocale()
    const posts = await loadBlogIndex(locale)
    const post = posts.find(({ url }) => url === `${ROUTES.BLOG.INDEX}/${params._splat}`)

    if (post) {
      const t = await cachedTranslator({ locale, namespace: NAMESPACES.PAGES.BLOG, queryClient: context.queryClient })
      await preloadBlogContent(post.path)

      const { author, date, description = post.summary ?? "", metaDescription = description, title, updated = date } = post

      return {
        author,
        links: posts.map((other) => toBlogPostLink({ locale, post: other })),
        metadata: {
          author: pageAuthor(author),
          dates: { date, updated },
          description: metaDescription,
          section: t("name"),
          title: post.metaTitle ?? formatPostText({ locale, text: title }),
          type: SEO.OPEN_GRAPH_TYPE.ARTICLE,
        },
        post: toBlogPostPage({ locale, post, posts }),
      }
    }

    throw notFound()
  },

  head: pageHead,
  pendingComponent: BlogPostPending,
})
