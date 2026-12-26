import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PostFinderLayoutPending } from "~/src/presentation/components/custom/blog/post-finder-layout-pending"
import { PostRowsPending } from "~/src/presentation/components/custom/blog/post-rows-pending"
import { ContentPagePending } from "~/src/presentation/components/custom/page/content-page-pending"

export const BlogArchivePending = (): JSX.Element => (
  <ContentPagePending>
    <PostFinderLayoutPending>
      <PostRowsPending />
      <div className="mt-10 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <Skeleton className="h-11 w-40 rounded-lg" />
        <Skeleton className="h-lh w-24 scale-y-70 text-spec" />
      </div>
    </PostFinderLayoutPending>
  </ContentPagePending>
)
