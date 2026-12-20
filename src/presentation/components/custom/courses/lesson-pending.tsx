import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CurriculumPending } from "~/src/presentation/components/custom/courses/curriculum-pending"
import { PlayerPending } from "~/src/presentation/components/custom/courses/player-pending"

const LESSONS = ["first", "second", "third", "fourth", "fifth"] as const

export const LessonPending = (): JSX.Element => (
  <section aria-busy="true" className="relative">
    <div className="mx-auto grid w-full max-w-site gap-8 px-4 pt-6 pb-20 md:px-6 md:pt-8 lg:grid-cols-[18rem_minmax(0,1fr)] xl:gap-10">
      <div className="max-lg:hidden">
        <div className="px-3">
          <Skeleton className="h-lh w-16 scale-y-70 text-body-sm" />
          <Skeleton className="mt-1 h-lh w-4/5 scale-y-70 text-title" />
        </div>
        <div className="mt-6">
          <CurriculumPending compact />
        </div>
        <div className="mt-2 flex flex-col gap-3 px-3 text-body-sm">
          {LESSONS.map((lesson) => (
            <Skeleton className="h-lh w-4/5 scale-y-70" key={lesson} />
          ))}
        </div>
      </div>
      <div className="min-w-0">
        <PlayerPending />
        <div className="mt-3 flex items-center justify-between gap-2 border-b border-border pb-3">
          <Skeleton className="h-8 w-36 rounded-md" />
          <Skeleton className="h-8 w-44 rounded-md" />
        </div>
        <div className="mx-auto max-w-3xl pt-10">
          <Skeleton className="h-lh w-full max-w-[22ch] scale-y-75 text-headline-peak" />
          <Skeleton className="mt-4 h-lh w-44 scale-y-70 text-label" />
          <div className="mt-6 flex flex-col text-lead">
            <Skeleton className="h-lh w-full scale-y-70" />
            <Skeleton className="h-lh w-1/2 scale-y-70" />
          </div>
        </div>
      </div>
    </div>
  </section>
)
