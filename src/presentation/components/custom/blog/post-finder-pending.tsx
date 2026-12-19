import type { JSX } from "react"

import { BLOG_FINDER_TOPICS, BLOG_SORTS } from "~/src/data/blog"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { BlogLabelPending } from "~/src/presentation/components/custom/blog/blog-label-pending"
import { PostRailPending } from "~/src/presentation/components/custom/blog/post-rail-pending"

export const BLOG_FINDER_CLASSES = {
  BAR: "sticky top-header z-30 -mx-6 border-b border-border bg-background/72 px-6 py-3 backdrop-blur-xl md:-mx-10 md:px-10 lg:static lg:z-auto lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none",
  BODY: "custom-scrollbar hidden lg:mt-4 lg:-mr-3 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-5 lg:overflow-y-auto lg:pr-3",
  INDEX: "flex min-h-32 flex-1 flex-col",
  INDEX_LIST:
    "-mr-3 min-h-0 flex-1 scroll-pt-3 scroll-pb-10 pt-3 pb-10 [mask-image:linear-gradient(to_bottom,transparent,#000_0.75rem,#000_calc(100%-2.5rem),transparent)]",
  LAYOUT: "mt-8 md:mt-10 lg:mt-16 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-x-12 xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-x-16",
  MAIN: "mt-10 min-w-0 md:mt-14 lg:mt-0",
  PANEL: "lg:sticky lg:top-24 lg:flex lg:max-h-[calc(100dvh-7.5rem)] lg:flex-col",
} as const

const TOPICS = Array.from({ length: BLOG_FINDER_TOPICS + 1 }, (_, index) => index)

export const PostFinderPending = (): JSX.Element => (
  <div className={BLOG_FINDER_CLASSES.BAR}>
    <div className={BLOG_FINDER_CLASSES.PANEL}>
      <div className="flex items-center gap-2">
        <Skeleton className="h-10 min-w-0 flex-1 rounded-md" />
        <Skeleton className="h-10 w-28 rounded-md lg:hidden" />
      </div>
      <div className={BLOG_FINDER_CLASSES.BODY}>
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
        <div className={BLOG_FINDER_CLASSES.INDEX}>
          <BlogLabelPending />
          <div className="min-h-0 flex-1 overflow-hidden">
            <PostRailPending />
          </div>
        </div>
      </div>
    </div>
  </div>
)
