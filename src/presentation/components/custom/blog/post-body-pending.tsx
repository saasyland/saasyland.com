import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

const PARAGRAPHS = ["first", "second", "third", "fourth"] as const

export const PostBodyPending = (): JSX.Element => (
  <div className="flex min-w-0 flex-col gap-6 text-lg/[1.72]">
    {PARAGRAPHS.map((paragraph) => (
      <div className="flex flex-col" key={paragraph}>
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-2/5 scale-y-70" />
      </div>
    ))}
  </div>
)
