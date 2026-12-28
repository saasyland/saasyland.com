import type { JSX } from "react"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { FeaturedPostsPending } from "~/src/presentation/components/custom/blog/featured-posts-pending"
import { PostFinderLayoutPending } from "~/src/presentation/components/custom/blog/post-finder-layout-pending"
import { PostRowsPending } from "~/src/presentation/components/custom/blog/post-rows-pending"
import { RecentPostsListPending } from "~/src/presentation/components/custom/blog/recent-posts-list-pending"
import { ContentPagePending } from "~/src/presentation/components/custom/page/content-page-pending"

export const BlogIndexPending = (): JSX.Element => (
  <ContentPagePending>
    <div className="mt-6 flex py-1.5 text-label">
      <Skeleton className="h-lh w-28 scale-y-70" />
    </div>
    <PostFinderLayoutPending>
      <div className="flex flex-col gap-20 md:gap-28">
        <FeaturedPostsPending />
        <div className="grid gap-x-12 gap-y-14 md:grid-cols-2">
          <RecentPostsListPending count={BLOG.HIGHLIGHTS.LATEST} />
          <RecentPostsListPending count={BLOG.HIGHLIGHTS.UPDATED} />
        </div>
        <div className="border-t border-border pt-16 md:pt-20">
          <div className="flex items-baseline justify-between gap-6">
            <Skeleton className="h-lh w-36 scale-y-75 text-headline-support" />
            <Skeleton className="h-lh w-16 scale-y-70 text-spec" />
          </div>
          <PostRowsPending className="mt-10" />
        </div>
      </div>
    </PostFinderLayoutPending>
  </ContentPagePending>
)
