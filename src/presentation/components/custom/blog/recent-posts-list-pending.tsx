import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PostFactsPending } from "~/src/presentation/components/custom/blog/post-facts-pending"

export const RecentPostsListPending = ({ count }: { readonly count: number }): JSX.Element => (
  <div>
    <Skeleton className="h-lh w-40 scale-y-75 text-headline-support" />
    <div className="mt-6 border-t border-border">
      {Array.from({ length: count }, (_, row) => (
        <div className="border-b border-border py-5" key={row}>
          <PostFactsPending />
          <Skeleton className="mt-2 h-lh w-4/5 scale-y-70 text-title" />
        </div>
      ))}
    </div>
  </div>
)
