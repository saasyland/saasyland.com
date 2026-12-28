import type { JSX } from "react"

import { createFileRoute, notFound } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"
import { loadBlogIndex } from "virtual:content-indexes"

import { MotionProvider } from "~/src/providers/motion-provider"

import { toBlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { SEO } from "~/src/modules/_core/constants/seo"
import { blogZodSchemas } from "~/src/modules/_core/zod/blog"

import { useBlogAuthor } from "~/src/hooks/blog/use-blog-author"

import { pageHead } from "~/src/lib/seo/page-head"

import { AuthorLinks } from "~/src/presentation/components/custom/blog/author-links"
import { AuthorPending } from "~/src/presentation/components/custom/blog/author-pending"
import { AuthorPhoto } from "~/src/presentation/components/custom/blog/author-photo"
import { AuthorStructuredData } from "~/src/presentation/components/custom/blog/author-structured-data"
import { BackToBlogLink } from "~/src/presentation/components/custom/blog/back-to-blog-link"
import { PostRow } from "~/src/presentation/components/custom/blog/post-row"
import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"

const POSTS_TITLE_ID = "author-posts"

const AuthorPage = (): JSX.Element => {
  const t = useTranslations("pages")

  const { posts } = Route.useLoaderData()
  const { bio, name, role } = useBlogAuthor()

  return (
    <section className="relative">
      <AuthorStructuredData />
      <div className="mx-auto w-full max-w-site px-6 py-section md:px-10 md:py-28">
        <BackToBlogLink />

        <div className="mt-10 flex flex-col gap-8 md:flex-row md:items-start md:gap-12">
          <AuthorPhoto className="size-28 md:size-36" isPriority sizes="(min-width: 48rem) 9rem, 7rem" />
          <div className="min-w-0">
            <p className="text-label text-muted-foreground uppercase">{t("authors.label")}</p>
            <h1 className="mt-3 text-display-gate text-balance text-foreground">{name}</h1>
            <p className="mt-4 text-statement text-pretty text-foreground">{role}</p>
            <p className="mt-5 max-w-[62ch] text-lead text-pretty text-muted-foreground">{bio}</p>
            <div className="mt-6 -ml-1.5">
              <AuthorLinks />
            </div>
          </div>
        </div>

        <section aria-labelledby={POSTS_TITLE_ID} className="mt-20 border-t border-border pt-16 md:mt-28 md:pt-20">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h2 className="text-headline-support text-balance text-foreground" id={POSTS_TITLE_ID}>
              {t("authors.posts", { name })}
            </h2>
            <p className="text-spec text-muted-foreground tabular-nums">{t("blog.archive.count", { count: posts.length })}</p>
          </div>
          <MotionProvider>
            <HighlightGroup className="-mx-4 mt-10 divide-y divide-border border-y border-border md:-mx-6" name="author-highlight">
              {posts.map((post) => (
                <PostRow key={post.url} post={post} />
              ))}
            </HighlightGroup>
          </MotionProvider>
        </section>

        <p className="mt-10 text-body-sm text-muted-foreground">{t("authors.disclaimer")}</p>
      </div>
    </section>
  )
}

export const Route = createFileRoute("/_site/_marketing/authors/$author")({
  component: AuthorPage,

  loader: async ({ params }) => {
    const author = blogZodSchemas.author.safeParse(params.author).data

    if (author) {
      const locale = getCurrentLocale()
      const posts = await loadBlogIndex(locale)

      return {
        author,
        metadata: { type: SEO.OPEN_GRAPH_TYPE.PROFILE },
        posts: posts.filter((post) => post.author === params.author).map((post) => toBlogPostSummary({ locale, post })),
      }
    }

    throw notFound()
  },

  head: pageHead,
  pendingComponent: AuthorPending,
  staticData: { namespace: NAMESPACES.PAGES.AUTHORS, sharedNamespaces: [NAMESPACES.PAGES.BLOG] },
})
