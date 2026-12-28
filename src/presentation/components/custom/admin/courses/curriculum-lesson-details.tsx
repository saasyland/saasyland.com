import type { JSX } from "react"

import { TEXT } from "~/src/modules/_core/constants/text"
import type { Course } from "~/src/modules/course/course.types"
import { LESSON } from "~/src/modules/lesson/lesson.constants"

import { formatClock } from "~/src/lib/time/duration"

export const CurriculumLessonDetails = ({ lesson }: { readonly lesson: Course["editorLesson"] }): JSX.Element => {
  const { format, slug, video } = lesson

  if (format === LESSON.FORMAT.TEXT || !video) {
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
        {TEXT.SEPARATOR}
        {formatClock(video.durationMs)}
      </span>
    </>
  )
}
