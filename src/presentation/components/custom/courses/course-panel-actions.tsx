import type { JSX } from "react"

import { Play } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { nextLessonToWatch } from "~/src/modules/course/course.utils"

import { CoursePanelUnlock } from "~/src/presentation/components/custom/courses/course-panel-unlock"
import { CtaLink } from "~/src/presentation/components/custom/cta-link"

interface CoursePanelActionsProps {
  readonly courseSlug: string
  readonly lessons: readonly Course["pageLesson"][]
  readonly viewer: Course["page"]["viewer"]
}

export const CoursePanelActions = ({ courseSlug, lessons, viewer }: CoursePanelActionsProps): JSX.Element | undefined => {
  const t = useTranslations("pages.courses.course")

  const next = nextLessonToWatch(lessons)
  const hasLockedLessons = lessons.some((lesson) => lesson.locked && !lesson.recording)

  if (!next && !hasLockedLessons) {
    return
  }

  return (
    <div className="mt-5 flex flex-col gap-3">
      {next && (
        <CtaLink
          variant={hasLockedLessons ? "secondary" : "primary"}
          params={{ course: courseSlug, lesson: next.slug }}
          to="/courses/$course/$lesson"
        >
          <Play aria-hidden className="size-3.5 fill-current" strokeWidth={0} />
          {lessons.some((lesson) => lesson.completed) ? t("continue", { title: next.title }) : t("start")}
        </CtaLink>
      )}
      {hasLockedLessons && <CoursePanelUnlock {...viewer} />}
    </div>
  )
}
