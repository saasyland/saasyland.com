import type { JSX } from "react"

import { BLOG_FINDER_TOPICS, BLOG_SORTS } from "~/src/data/blog"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { BlogLabelPending } from "~/src/presentation/components/custom/blog/blog-label-pending"
import { POST_FINDER_CLASSES } from "~/src/presentation/components/custom/blog/post-finder-styles"
import { PostRailPending } from "~/src/presentation/components/custom/blog/post-rail-pending"

const TOPICS = Array.from({ length: BLOG_FINDER_TOPICS + 1 }, (_, index) => index)

export const PostFinderPending = (): JSX.Element => (
  <div className={POST_FINDER_CLASSES.BAR}>
    <div className={POST_FINDER_CLASSES.PANEL}>
      <div className="flex items-center gap-2">
        <Skeleton className="h-10 min-w-0 flex-1 rounded-md" />
        <Skeleton className="h-10 w-28 rounded-md lg:hidden" />
      </div>
      <div className={POST_FINDER_CLASSES.BODY}>
        <div className="shrink-0">
          <BlogLabelPending />
          <div className="mt-3 flex flex-col">
            {BLOG_SORTS.map((sort) => (
              <div className="border-l border-border py-1.5 pl-4 text-body-sm" key={sort}>
                <Skeleton className="h-lh w-1/2 scale-y-70" />
              </div>
            ))}
          </div>
        </div>
        <div className="shrink-0">
          <BlogLabelPending />
          <div className="mt-3 flex flex-col">
            {TOPICS.map((topic) => (
              <div className="border-l border-border py-1.5 pl-4 text-body-sm" key={topic}>
                <Skeleton className="h-lh w-3/4 scale-y-70" />
              </div>
            ))}
            <div className="border-l border-border py-1.5 pl-4 text-body-sm">
              <Skeleton className="h-lh w-2/3 scale-y-70" />
            </div>
          </div>
        </div>
        <div className={POST_FINDER_CLASSES.INDEX}>
          <BlogLabelPending />
          <div className="min-h-0 flex-1 overflow-hidden">
            <PostRailPending />
          </div>
        </div>
      </div>
    </div>
  </div>
)
