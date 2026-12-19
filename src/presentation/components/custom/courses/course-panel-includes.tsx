import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { isFreePreview } from "~/src/modules/course/course.utils"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"

import { wholeMinutes } from "~/src/lib/duration"

import { CoursePanelItem } from "~/src/presentation/components/custom/courses/course-panel-item"

const TITLE_ID = "course-includes"

interface CoursePanelIncludesProps {
  readonly course: Pick<Course["page"]["course"], "level" | "materials">
  readonly lessons: readonly Course["pageLesson"][]
}

export const CoursePanelIncludes = ({ course: { level, materials }, lessons }: CoursePanelIncludesProps): JSX.Element => {
  const t = useTranslations("pages.courses")

  const { offer } = useCourseAccessNames()
  const previews = lessons.filter((lesson) => isFreePreview(lesson)).length
  const durationMs = lessons.reduce((total, lesson) => total + (lesson.durationMs ?? 0), 0)

  return (
    <div className="border-t border-border p-6">
      <h2 className="text-spec text-muted-foreground" id={TITLE_ID}>
        {t("course.includes.title")}
      </h2>
      <ul aria-labelledby={TITLE_ID} className="mt-3 flex flex-col">
        <CoursePanelItem>{t("catalogue.lessons", { count: lessons.length })}</CoursePanelItem>
        {durationMs > 0 && <CoursePanelItem>{t("course.includes.video", { minutes: wholeMinutes(durationMs) })}</CoursePanelItem>}
        {previews > 0 && <CoursePanelItem>{t("catalogue.previews", { count: previews })}</CoursePanelItem>}
        {materials > 0 && <CoursePanelItem>{t("course.includes.materials", { count: materials })}</CoursePanelItem>}
        {lessons.some((lesson) => lesson.captioned) && <CoursePanelItem>{t("course.includes.captions")}</CoursePanelItem>}
        <CoursePanelItem>{t("course.includes.progress")}</CoursePanelItem>
        <CoursePanelItem>{t("course.includes.level", { level: t(`levels.${level}`) })}</CoursePanelItem>
        <CoursePanelItem>{t("course.includes.updates", { offer })}</CoursePanelItem>
      </ul>
    </div>
  )
}
