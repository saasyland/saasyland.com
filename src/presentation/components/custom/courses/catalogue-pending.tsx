import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CourseBadgesPending } from "~/src/presentation/components/custom/courses/course-badges-pending"
import { CourseCardBodyPending } from "~/src/presentation/components/custom/courses/course-card-body-pending"
import { SECTION_CLASSES } from "~/src/presentation/components/custom/section-styles"

const CARDS = ["first", "second"] as const

export const CataloguePending = (): JSX.Element => (
  <section aria-busy="true" className="relative">
    <div className={SECTION_CLASSES.CONTAINER}>
      <Skeleton className="h-lh w-full max-w-[14ch] scale-y-75 text-headline-peak" />
      <div className="mt-6 flex max-w-2xl flex-col text-lead">
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-3/5 scale-y-70" />
      </div>
      <div className="mt-14 grid overflow-hidden rounded-lg border border-border bg-card md:mt-20 lg:grid-cols-[1.4fr_1fr]">
        <Skeleton className="aspect-video w-full rounded-none" />
        <div className="p-7 md:p-10">
          <CourseBadgesPending />
          <div className="mt-6">
            <CourseCardBodyPending />
          </div>
        </div>
      </div>
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {CARDS.map((card) => (
          <div className="overflow-hidden rounded-lg border border-border bg-card" key={card}>
            <Skeleton className="aspect-video w-full rounded-none" />
            <div className="p-6 md:p-8">
              <CourseCardBodyPending />
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
)
