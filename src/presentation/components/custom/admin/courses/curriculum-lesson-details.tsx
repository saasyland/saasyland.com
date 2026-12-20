import type { JSX } from "react"

import type { Course } from "~/src/modules/course/course.types"
import { LESSON_FORMAT } from "~/src/modules/lesson/lesson.constants"

import { TEXT_SEPARATOR } from "~/src/presentation/theme/typography"

import { formatClock } from "~/src/lib/duration"

export const CurriculumLessonDetails = ({ lesson }: { readonly lesson: Course["editorLesson"] }): JSX.Element => {
  const { format, slug, video } = lesson

  if (format === LESSON_FORMAT.TEXT || !video) {
    return <span className="font-mono wrap-anywhere">{slug}</span>
  }

  return (
    <>
      <span className="flex min-w-0 items-baseline gap-x-2">
        <span className="font-mono wrap-anywhere">{slug}</span>
        <span aria-hidden>·</span>
      </span>
      <span className="min-w-0 wrap-anywhere tabular-nums">
        {video.title}
        {TEXT_SEPARATOR}
        {formatClock(video.durationMs)}
      </span>
    </>
  )
}
