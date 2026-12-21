import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { TRANSCRIPT_LIST_CLASS } from "~/src/presentation/components/custom/courses/course-styles"
import { LessonTranscriptSection } from "~/src/presentation/components/custom/courses/lesson-transcript-section"

const PENDING_LINES = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth"] as const

export const LessonTranscriptPending = (): JSX.Element => (
  <LessonTranscriptSection aria-busy="true">
    <div aria-hidden className={TRANSCRIPT_LIST_CLASS}>
      {PENDING_LINES.map((line) => (
        <div className="flex items-baseline gap-4 px-3 py-2 text-body-sm" key={line}>
          <Skeleton className="h-lh w-12 shrink-0 scale-y-70" />
          <Skeleton className="h-lh flex-1 scale-y-70" />
        </div>
      ))}
    </div>
  </LessonTranscriptSection>
)
