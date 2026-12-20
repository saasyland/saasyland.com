import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CourseBadgesPending } from "~/src/presentation/components/custom/courses/course-badges-pending"
import { CurriculumPending } from "~/src/presentation/components/custom/courses/curriculum-pending"

const INCLUDES = ["first", "second", "third", "fourth", "fifth", "sixth"] as const

export const CoursePending = (): JSX.Element => (
  <section aria-busy="true" className="relative">
    <div className="mx-auto grid w-full max-w-site px-6 pt-16 pb-section md:px-10 md:pt-24 md:pb-32 lg:grid-cols-[minmax(0,1fr)_0.75rem_23rem] lg:gap-x-10 xl:gap-x-14">
      <div className="min-w-0">
        <Skeleton className="h-lh w-24 scale-y-70 text-body-sm" />
        <div className="mt-8">
          <CourseBadgesPending />
        </div>
        <Skeleton className="mt-5 h-lh w-full max-w-[18ch] scale-y-75 text-display-gate" />
        <div className="mt-6 flex max-w-2xl flex-col text-lead">
          <Skeleton className="h-lh w-full scale-y-70" />
          <Skeleton className="h-lh w-2/5 scale-y-70" />
        </div>
        <Skeleton className="mt-6 h-lh w-72 scale-y-70 text-spec" />
        <Skeleton className="mt-16 h-lh w-40 scale-y-75 text-headline-support" />
        <div className="mt-8">
          <CurriculumPending />
        </div>
      </div>
      <div aria-hidden className="max-lg:hidden" />
      <div className="mt-12 overflow-hidden rounded-lg border border-border bg-card lg:mt-0 lg:self-start">
        <Skeleton className="aspect-video w-full rounded-none" />
        <div className="flex flex-col gap-3 p-6">
          <Skeleton className="h-lh w-40 scale-y-70 text-title" />
          <Skeleton className="h-11 w-full rounded-md" />
        </div>
        <div className="flex flex-col gap-2.5 border-t border-border p-6 text-body-sm">
          {INCLUDES.map((item) => (
            <Skeleton className="h-lh w-4/5 scale-y-70" key={item} />
          ))}
        </div>
      </div>
    </div>
  </section>
)
