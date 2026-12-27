import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { Course } from "~/src/modules/course/course.types"
import { lessonTotals } from "~/src/modules/lesson/lesson.utils"

import { wholeMinutes } from "~/src/lib/time/duration"

import { CURRICULUM_CLASSES } from "~/src/presentation/styles/classes/courses"

interface CurriculumChapterSummaryProps {
  readonly chapter: Pick<Course["page"]["chapters"][number], "lessons">
}

export const CurriculumChapterSummary = ({ chapter }: CurriculumChapterSummaryProps): JSX.Element => {
  const t = useTranslations("pages.courses.catalogue")

  const { durationMs, lessons, previews, recorded } = lessonTotals(chapter.lessons)
  const isPartlyRecorded = recorded > 0 && recorded < lessons
  const length = isPartlyRecorded ? t("recorded", { recorded, total: lessons }) : t("lessons", { count: lessons })

  return (
    <span
      className={cn(
        CURRICULUM_CLASSES.TITLE_COLUMN,
        "mt-1 flex flex-wrap gap-x-5 gap-y-1 text-spec font-normal whitespace-nowrap text-muted-foreground",
      )}
    >
      {recorded === 0 && <span>{t("recordingNow")}</span>}
      <span>{length}</span>
      {durationMs > 0 && <span className="tabular-nums">{t("minutes", { minutes: wholeMinutes(durationMs) })}</span>}
      {previews > 0 && <span className="dark:text-ring">{t("previews", { count: previews })}</span>}
    </span>
  )
}
