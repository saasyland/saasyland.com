import type { ComponentProps, JSX } from "react"

import { Link, getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { blogPostLink } from "~/src/lib/blog-link"
import { cn } from "~/src/lib/cn"
import { scrollIntoList } from "~/src/lib/scroll-into-list"

const route = getRouteApi("/_site/_marketing/blog/$")

interface PostRailListProps extends ComponentProps<"ul"> {
  readonly activeUrl?: string
  readonly posts: readonly { readonly title: string; readonly url: string }[]
}

export const PostRailList = ({ activeUrl, className, posts, ...props }: PostRailListProps): JSX.Element => (
  <ul className={cn("custom-scrollbar relative overflow-y-auto overscroll-contain pr-3", className)} {...props}>
    {posts.map((item) => (
      <li key={item.url} {...(item.url === activeUrl && { ref: scrollIntoList })}>
        <Link
          className="block border-l border-border py-1.5 pl-4 text-body-sm text-pretty text-muted-foreground transition-colors duration-200 ease-exp hover:border-ring hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[status=active]:border-ring data-[status=active]:text-ring"
          {...blogPostLink(item.url)}
        >
          {item.title}
        </Link>
      </li>
    ))}
  </ul>
)

export const PostRail = (): JSX.Element => {
  const t = useTranslations("pages.blog.post")

  const { post, posts } = route.useLoaderData()

  return (
    <aside className="hidden xl:block">
      <nav aria-labelledby="post-rail-title" className="sticky top-24">
        <p className="text-label text-muted-foreground uppercase" id="post-rail-title">
          {t("rail")}
        </p>
        <PostRailList activeUrl={post.url} className="mt-4 max-h-[calc(100dvh-11rem)]" posts={posts} />
      </nav>
    </aside>
  )
}
