import type { JSX } from "react"

import { FileText, Hourglass } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { LESSON_FORMAT } from "~/src/modules/lesson/lesson.constants"

import { formatClock } from "~/src/lib/time/duration"

interface LessonLengthProps {
  readonly lesson: Pick<Course["pageLesson"], "durationMs" | "format">
}

export const LessonLength = ({ lesson: { durationMs, format } }: LessonLengthProps): JSX.Element => {
  const t = useTranslations("components.custom.lesson-meta")

  if (format === LESSON_FORMAT.TEXT) {
    return (
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <FileText aria-hidden className="size-3 shrink-0" />
        <span className="truncate">{t("text")}</span>
      </span>
    )
  }

  if (typeof durationMs === "number") {
    return <span className="tabular-nums">{formatClock(durationMs)}</span>
  }

  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <Hourglass aria-hidden className="size-3 shrink-0" />
      <span className="truncate" data-slot="lesson-coming">
        {t("coming")}
      </span>
    </span>
  )
}
