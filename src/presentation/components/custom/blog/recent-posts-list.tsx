import type { JSX } from "react"

import { Link, getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { blogPostLink } from "~/src/lib/blog/blog-link"

import { PostDate } from "~/src/presentation/components/custom/blog/post-date"
import { PostFacts } from "~/src/presentation/components/custom/blog/post-facts"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.BLOG.INDEX)

interface RecentPostsListProps {
  readonly list: keyof Pick<ReturnType<typeof route.useLoaderData>, "latest" | "updated">
}

export const RecentPostsList = ({ list }: RecentPostsListProps): JSX.Element | undefined => {
  const t = useTranslations("pages.blog.index")

  const posts = route.useLoaderData()[list]
  const isUpdated = list === "updated"
  const titleId = `${list}-posts`

  if (posts.length === 0) {
    return
  }

  return (
    <section aria-labelledby={titleId}>
      <h2 className="text-headline-support text-balance text-foreground" id={titleId}>
        {isUpdated ? t("updated") : t("latest")}
      </h2>
      <ol className="mt-6 divide-y divide-border border-t border-border">
        {posts.map((post) => (
          <li className="group relative py-5" key={post.url}>
            <PostFacts post={post}>
              <PostDate isUpdated={isUpdated} post={post} />
            </PostFacts>
            <h3 className="mt-2 text-title text-balance text-foreground decoration-border underline-offset-4 group-hover:underline">
              <Link
                className="after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                {...blogPostLink(post.url)}
              >
                {post.title}
              </Link>
            </h3>
          </li>
        ))}
      </ol>
    </section>
  )
}
