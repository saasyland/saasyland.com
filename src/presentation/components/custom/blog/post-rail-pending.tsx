import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

const RAIL_POSTS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"] as const

export const PostRailPending = (): JSX.Element => (
  <div className="mt-4 flex flex-col">
    {RAIL_POSTS.map((item) => (
      <div className="border-l border-border py-1.5 pl-4 text-body-sm" key={item}>
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-2/3 scale-y-70" />
      </div>
    ))}
  </div>
)
