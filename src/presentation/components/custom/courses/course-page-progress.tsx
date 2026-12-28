import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { courseLessons } from "~/src/modules/course/course.utils"

import { useCoursePage } from "~/src/hooks/courses/use-course-page"

import { Progress, ProgressLabel } from "~/src/presentation/components/shadcn/progress"

export const CoursePageProgress = (): JSX.Element => {
  const t = useTranslations("pages.courses.course")
  const page = useCoursePage()

  const lessons = courseLessons(page)
  const completed = lessons.filter((lesson) => lesson.completed).length

  return (
    <Progress className="mt-8 max-w-md **:data-[slot=progress-indicator]:bg-ring" maxValue={lessons.length} value={completed}>
      <ProgressLabel className="text-spec text-muted-foreground">{t("progress", { completed, total: lessons.length })}</ProgressLabel>
    </Progress>
  )
}
