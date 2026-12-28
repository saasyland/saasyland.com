import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { courseLessons } from "~/src/modules/course/course.utils"
import { lessonTotals } from "~/src/modules/lesson/lesson.utils"

import { useCourseAccessNames } from "~/src/hooks/courses/use-course-access-names"
import { useCoursePage } from "~/src/hooks/courses/use-course-page"

import { wholeMinutes } from "~/src/lib/time/duration"

import { CoursePanelItem } from "~/src/presentation/components/custom/courses/course-panel-item"

const TITLE_ID = "course-includes"

export const CoursePanelIncludes = (): JSX.Element => {
  const t = useTranslations("pages.courses")
  const page = useCoursePage()

  const { offer } = useCourseAccessNames()
  const { level, materials } = page.course
  const lessons = courseLessons(page)
  const { durationMs, previews } = lessonTotals(lessons)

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
