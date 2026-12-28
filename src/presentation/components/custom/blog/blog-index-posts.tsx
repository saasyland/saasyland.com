import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { MotionProvider } from "~/src/providers/motion-provider"

import { FeaturedPosts } from "~/src/presentation/components/custom/blog/featured-posts"
import { PostArchive } from "~/src/presentation/components/custom/blog/post-archive"
import { PostFinderLayout } from "~/src/presentation/components/custom/blog/post-finder-layout"
import { RecentPosts } from "~/src/presentation/components/custom/blog/recent-posts"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.BLOG.INDEX)

export const BlogIndexPosts = (): JSX.Element => {
  const t = useTranslations("pages.blog.index")

  const { posts } = route.useLoaderData()

  if (posts.length === 0) {
    return <p className="mt-10 border-y border-border py-10 text-body text-muted-foreground md:mt-14">{t("empty")}</p>
  }

  return (
    <PostFinderLayout>
      <div className="flex flex-col gap-20 md:gap-28">
        <FeaturedPosts />
        <RecentPosts />
        <MotionProvider>
          <PostArchive />
        </MotionProvider>
      </div>
    </PostFinderLayout>
  )
}
