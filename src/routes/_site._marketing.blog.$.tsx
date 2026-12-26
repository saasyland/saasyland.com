import type { JSX } from "react"

import { createFileRoute, isNotFound, notFound } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"
import { loadBlogIndex } from "virtual:content-indexes"

import { relatedBlogPosts, toBlogPostLink, toBlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import { preloadBlogContent } from "~/src/integrations/fumadocs/fumadocs.blog-content"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { OPEN_GRAPH_TYPE } from "~/src/modules/_core/constants/seo"

import { buildBlogPostStructuredData, pageAuthor } from "~/src/lib/blog/blog-seo"
import { notFoundHead } from "~/src/lib/seo/not-found"
import { buildPageHead } from "~/src/lib/seo/seo"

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
import { PostSummary } from "~/src/presentation/components/custom/blog/post-summary"
import { PostToc } from "~/src/presentation/components/custom/blog/post-toc"
import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"
import { InlineTableOfContents } from "~/src/presentation/components/custom/navigation/inline-table-of-contents"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const BlogPostPage = (): JSX.Element => {
  const t = useTranslations("pages.blog")

  const { locale, post, section } = Route.useLoaderData()
  const { date, image = "", summary = "", updated = date } = post

  const tags = post.tags.map((tag) => t(`tags.${tag}`))
  const structuredData = buildBlogPostStructuredData({
    author: post.author,
    authorRole: t(`authors.${post.author}.role`),
    baseUrl: APP_URL,
    blogTitle: section,
    date,
    description: post.description ?? summary,
    image,
    keywords: tags,
    locale,
    title: post.title,
    updated,
    url: post.url,
  })

  return (
    <article className="relative">
      {tags.map((tag) => (
        <meta content={tag} key={tag} property="article:tag" />
      ))}
      <StructuredData data={structuredData} />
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

const NAMESPACE = "pages.blog"

export const Route = createFileRoute("/_site/_marketing/blog/$")({
  component: BlogPostPage,

  loader: async ({ context, params }) => {
    const locale = getCurrentLocale()
    const [posts, blog] = await Promise.all([
      loadBlogIndex(locale),
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    const post = posts.find(({ url }) => url === `${ROUTES.BLOG.INDEX}/${params._splat ?? ""}`)
    if (post) {
      await preloadBlogContent(post.path)

      const { author, description, image, imageAlt, imageSrcSet, metaDescription, metaTitle, path, toc, updated } = post

      return {
        author: pageAuthor(author),
        locale,
        post: {
          ...toBlogPostSummary({ locale, post }),
          author,
          description,
          image,
          imageAlt,
          imageSrcSet,
          metaDescription,
          metaTitle,
          path,
          related: relatedBlogPosts({ locale, post, posts }),
          toc,
          updated,
        },
        posts: posts.map((other) => toBlogPostLink({ post: other, locale })),
        section: blog.title,
      }
    }

    throw notFound()
  },

  head: async ({ loaderData, match }) => {
    if (isNotFound(match.error)) {
      return notFoundHead(getCurrentLocale())
    }

    if (loaderData) {
      const { author, locale, post, section } = loaderData
      const { date, summary = "", updated = date } = post

      return buildPageHead({
        author,
        dates: { date, updated },
        description: post.metaDescription ?? post.description ?? summary,
        locale,
        pathname: post.url,
        section,
        title: post.metaTitle ?? post.title,
        type: OPEN_GRAPH_TYPE.ARTICLE,
      })
    }

    return buildPageHead({ pathname: ROUTES.BLOG.INDEX, type: OPEN_GRAPH_TYPE.ARTICLE })
  },

  pendingComponent: BlogPostPending,
  staticData: { namespaces: [NAMESPACE] },
})
