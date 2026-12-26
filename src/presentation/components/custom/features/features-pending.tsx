import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { ContentPagePending } from "~/src/presentation/components/custom/page/content-page-pending"

const GROUPS = ["first", "second", "third"] as const

const FEATURES = ["first", "second", "third", "fourth"] as const

export const FeaturesPending = (): JSX.Element => (
  <ContentPagePending>
    <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:gap-x-8">
      <Skeleton className="h-lh w-64 scale-y-70 text-body-sm" />
      <Skeleton className="h-lh w-80 scale-y-70 text-body-sm" />
    </div>

    <div className="mt-16 flex flex-col gap-16 md:mt-20 md:gap-20">
      {GROUPS.map((group) => (
        <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[16rem_1fr]" key={group}>
          <Skeleton className="h-lh w-4/5 scale-y-70 text-headline-support" />
          <div className="grid gap-x-10 gap-y-7 rounded-lg border border-border bg-card p-6 md:grid-cols-2 md:p-8">
            {FEATURES.map((feature) => (
              <div className="flex gap-3" key={feature}>
                <Skeleton className="mt-1 size-3.5 shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Skeleton className="h-lh w-3/5 scale-y-70 text-body" />
                  <Skeleton className="h-lh w-full scale-y-70 text-body-sm" />
                  <Skeleton className="h-lh w-2/3 scale-y-70 text-body-sm" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  </ContentPagePending>
)
