import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { PostRailList } from "~/src/presentation/components/custom/blog/post-rail-list"

const route = getRouteApi("/_site/_marketing/blog/$")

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
