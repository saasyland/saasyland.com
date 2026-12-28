import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { ROUTES } from "~/src/routes"

export const LessonUpNext = (): JSX.Element | undefined => {
  const t = useTranslations("pages.courses.lesson")
  const { course, next } = useLessonPage()

  if (next) {
    return (
      <Link
        className="group inline-flex h-8 max-w-full min-w-0 items-center gap-2 rounded-md px-3 text-body-sm font-medium text-foreground transition-colors hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        params={{ course: course.slug, lesson: next.slug }}
        to={ROUTES.COURSES.LESSON}
      >
        <span className="max-sm:hidden">{t("upNext")}</span>{" "}
        <span className="min-w-0 truncate sm:font-normal sm:text-muted-foreground">{next.title}</span>
        <ArrowRight
          aria-hidden
          className="size-3.5 shrink-0 transition-transform duration-200 ease-exp motion-safe:group-hover:translate-x-0.5"
        />
      </Link>
    )
  }
}
