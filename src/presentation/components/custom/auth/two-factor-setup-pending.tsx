import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const STAFF_TWO_FACTOR_NEEDS = ["app", "password", "codes"] as const

export const TwoFactorSetupPending = (): JSX.Element => (
  <div aria-busy="true" className="flex flex-col">
    <Skeleton className="size-11 rounded-full" />
    <Skeleton className="mt-6 h-lh w-4/5 scale-y-70 text-headline-support" />
    <div className="mt-3 flex flex-col text-body">
      <Skeleton className="h-lh w-full scale-y-70" />
      <Skeleton className="h-lh w-full scale-y-70" />
      <Skeleton className="h-lh w-1/2 scale-y-70" />
    </div>
    <div className="mt-10 flex flex-col gap-6">
      <div className="rounded-lg border border-border bg-card p-5">
        <Skeleton className="h-lh w-32 scale-y-70 text-body-sm" />
        <div className="mt-3 flex flex-col gap-2.5">
          {STAFF_TWO_FACTOR_NEEDS.map((need) => (
            <div className="flex items-start gap-2.5 text-body-sm" key={need}>
              <Skeleton className="mt-0.75 size-3.5 shrink-0 rounded-sm" />
              <Skeleton className="h-lh w-4/5 scale-y-70" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full rounded-md" />
        <Skeleton className="h-11 w-full rounded-md" />
      </div>
    </div>
  </div>
)
