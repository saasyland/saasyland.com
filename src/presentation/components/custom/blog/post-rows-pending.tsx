import type { ComponentProps, JSX } from "react"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

const ROWS = Array.from({ length: BLOG.ARCHIVE.PAGE_SIZE }, (_, index) => index)

export const PostRowsPending = (props: ComponentProps<"div">): JSX.Element => (
  <div {...props}>
    <div className="-mx-4 divide-y divide-border border-y border-border md:-mx-6">
      {ROWS.map((row) => (
        <div className="grid gap-x-10 gap-y-2 px-4 py-7 md:grid-cols-[10rem_1fr] md:px-6 md:py-8" key={row}>
          <div className="flex flex-col text-spec">
            <Skeleton className="h-lh w-24 scale-y-70" />
            <Skeleton className="mt-1 h-lh w-20 scale-y-70" />
          </div>
          <div className="min-w-0">
            <Skeleton className="h-lh w-3/5 scale-y-70 text-title" />
            <div className="mt-2 flex max-w-[68ch] flex-col text-body">
              <Skeleton className="h-lh w-full scale-y-70" />
              <Skeleton className="h-lh w-full scale-y-70" />
              <Skeleton className="h-lh w-2/5 scale-y-70" />
            </div>
            <Skeleton className="mt-4 h-lh w-80 max-w-full scale-y-70 text-label" />
          </div>
        </div>
      ))}
    </div>
  </div>
)
