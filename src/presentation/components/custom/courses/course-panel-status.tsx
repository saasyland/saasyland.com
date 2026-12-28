import type { JSX } from "react"

import { Check } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { courseLessons } from "~/src/modules/course/course.utils"
import { lessonTotals } from "~/src/modules/lesson/lesson.utils"

import { useCoursePage } from "~/src/hooks/courses/use-course-page"

import { RecordingNow } from "~/src/presentation/components/custom/courses/recording-now"

export const CoursePanelStatus = (): JSX.Element => {
  const t = useTranslations("pages.courses")

  const lessons = courseLessons(useCoursePage())
  const { recorded } = lessonTotals(lessons)

  if (recorded === 0) {
    return (
      <div>
        <RecordingNow className="text-title" />
        <p className="mt-2 text-body-sm text-pretty text-muted-foreground">{t("course.recording")}</p>
      </div>
    )
  }

  if (lessons.every((lesson) => !lesson.locked)) {
    return (
      <p className="inline-flex items-center gap-2 text-title text-foreground">
        <Check aria-hidden className="size-4 text-ring" strokeWidth={2.5} />
        {t("course.panel.access")}
      </p>
    )
  }

  return <p className="text-title text-foreground">{t("catalogue.recorded", { recorded, total: lessons.length })}</p>
}
