import type { JSX } from "react"

import { Play } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { courseLessons } from "~/src/modules/course/course.utils"
import { nextLessonToWatch } from "~/src/modules/lesson/lesson.utils"

import { useCoursePage } from "~/src/hooks/courses/use-course-page"

import { CoursePanelUnlock } from "~/src/presentation/components/custom/courses/course-panel-unlock"
import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"

import { ROUTES } from "~/src/routes"

export const CoursePanelActions = (): JSX.Element | undefined => {
  const t = useTranslations("pages.courses.course")
  const page = useCoursePage()

  const lessons = courseLessons(page)
  const next = nextLessonToWatch(lessons)
  const hasLockedLessons = lessons.some((lesson) => lesson.locked && !lesson.recording)

  if (next || hasLockedLessons) {
    return (
      <div className="mt-5 flex flex-col gap-3">
        {next && (
          <CtaLink
            variant={hasLockedLessons ? "secondary" : "primary"}
            params={{ course: page.course.slug, lesson: next.slug }}
            to={ROUTES.COURSES.LESSON}
          >
            <Play aria-hidden className="size-3.5 fill-current" strokeWidth={0} />
            {lessons.some((lesson) => lesson.completed) ? t("continue", { title: next.title }) : t("start")}
          </CtaLink>
        )}
        {hasLockedLessons && <CoursePanelUnlock />}
      </div>
    )
  }
}
