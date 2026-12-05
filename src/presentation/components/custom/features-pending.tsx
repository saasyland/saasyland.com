import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { ContentPagePending } from "~/src/presentation/components/custom/content-page"

const GROUPS = ["first", "second", "third"] as const

const FEATURES = ["first", "second", "third", "fourth"] as const

export const FeaturesPending = (): JSX.Element => (
  <ContentPagePending>
    <div className="mt-10 grid max-w-3xl gap-4 sm:grid-cols-2">
      <Skeleton className="h-lh w-full scale-y-70 text-body-sm" />
      <Skeleton className="h-lh w-full scale-y-70 text-body-sm" />
    </div>

    <div className="mt-16 flex flex-col gap-16 md:mt-20 md:gap-20">
      {GROUPS.map((group) => (
        <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[16rem_1fr]" key={group}>
          <Skeleton className="h-lh w-4/5 scale-y-70 text-headline-support" />
          <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-2">
            {FEATURES.map((feature) => (
              <div className="flex flex-col gap-2 bg-background p-6 md:p-7" key={feature}>
                <Skeleton className="h-lh w-3/5 scale-y-70 text-title" />
                <Skeleton className="h-lh w-full scale-y-70 text-body-sm" />
                <Skeleton className="h-lh w-2/3 scale-y-70 text-body-sm" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  </ContentPagePending>
)
