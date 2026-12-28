import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { courseLessons } from "~/src/modules/course/course.utils"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { ROUTES } from "~/src/routes"

const CRUMB_CLASS =
  "rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

export const CourseContentsHeader = (): JSX.Element => {
  const t = useTranslations("pages.courses.course")
  const page = useLessonPage()

  const { course, viewer } = page
  const lessons = courseLessons(page)

  return (
    <div className="px-3">
      <p className="flex flex-wrap items-center gap-1.5 text-body-sm text-muted-foreground">
        <Link className={CRUMB_CLASS} to={ROUTES.COURSES.INDEX}>
          {t("breadcrumb")}
        </Link>
        <span aria-hidden>/</span>
      </p>
      <Link
        className={cn(CRUMB_CLASS, "mt-1 block text-title text-balance text-foreground")}
        params={{ course: course.slug }}
        to={ROUTES.COURSES.COURSE}
      >
        {course.title}
      </Link>
      {viewer.signedIn && (
        <p className="mt-2 text-spec text-muted-foreground">
          {t("progress", { completed: lessons.filter((lesson) => lesson.completed).length, total: lessons.length })}
        </p>
      )}
    </div>
  )
}
