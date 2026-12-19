import type { JSX } from "react"

import { Check } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"

import { RecordingNow } from "~/src/presentation/components/custom/courses/course-facts"

export const CoursePanelStatus = ({ lessons }: { readonly lessons: readonly Course["pageLesson"][] }): JSX.Element => {
  const t = useTranslations("pages.courses")

  const recorded = lessons.filter((lesson) => !lesson.recording).length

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
