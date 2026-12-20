import type { JSX } from "react"

import { BLOG_HIGHLIGHTS, FEATURED_BLOG_POSTS } from "~/src/data/blog"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PostFactsPending } from "~/src/presentation/components/custom/blog/post-facts-pending"
import { PostFinderLayoutPending } from "~/src/presentation/components/custom/blog/post-finder-layout-pending"
import { PostRowsPending } from "~/src/presentation/components/custom/blog/post-rows-pending"
import { RecentPostsListPending } from "~/src/presentation/components/custom/blog/recent-posts-list-pending"
import { ContentPagePending } from "~/src/presentation/components/custom/content-page-pending"

const SIDE_POSTS = FEATURED_BLOG_POSTS.slice(1)

export const BlogIndexPending = (): JSX.Element => (
  <ContentPagePending>
    <div className="mt-6 flex py-1.5 text-label">
      <Skeleton className="h-lh w-28 scale-y-70" />
    </div>
    <PostFinderLayoutPending>
      <div className="flex flex-col gap-20 md:gap-28">
        <div>
          <Skeleton className="h-lh w-36 scale-y-75 text-headline-support" />
          <div className="mt-6 flex flex-col overflow-hidden rounded-lg border border-border bg-card xl:grid xl:grid-cols-[1.3fr_1fr]">
            <Skeleton className="aspect-[2.4/1] rounded-none xl:aspect-auto xl:h-full" />
            <div className="flex flex-col p-7 md:p-10">
              <PostFactsPending />
              <div className="mt-5 flex flex-col text-headline-support">
                <Skeleton className="h-lh w-full scale-y-75" />
                <Skeleton className="h-lh w-2/3 scale-y-75" />
              </div>
              <div className="mt-4 flex flex-col text-body">
                <Skeleton className="h-lh w-full scale-y-70" />
                <Skeleton className="h-lh w-full scale-y-70" />
                <Skeleton className="h-lh w-1/2 scale-y-70" />
              </div>
              <Skeleton className="mt-6 h-lh w-56 scale-y-70 text-label" />
            </div>
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {SIDE_POSTS.map((post) => (
              <div className="overflow-hidden rounded-lg border border-border bg-card" key={post}>
                <Skeleton className="aspect-[2.4/1] rounded-none" />
                <div className="p-6 md:p-8">
                  <PostFactsPending />
                  <Skeleton className="mt-4 h-lh w-4/5 scale-y-70 text-title md:text-lead" />
                  <div className="mt-3 flex flex-col text-body-sm">
                    <Skeleton className="h-lh w-full scale-y-70" />
                    <Skeleton className="h-lh w-2/3 scale-y-70" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="grid gap-x-12 gap-y-14 md:grid-cols-2">
          <RecentPostsListPending count={BLOG_HIGHLIGHTS.LATEST} />
          <RecentPostsListPending count={BLOG_HIGHLIGHTS.UPDATED} />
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
