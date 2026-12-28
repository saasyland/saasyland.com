import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { lastOpenedCourse } from "~/src/modules/course/course.utils"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Progress, ProgressLabel } from "~/src/presentation/components/shadcn/progress"

import { ContinueLearningAction } from "~/src/presentation/components/custom/courses/continue-learning-action"
import { ContinueLearningEmpty } from "~/src/presentation/components/custom/courses/continue-learning-empty"
import { CourseCover } from "~/src/presentation/components/custom/courses/course-cover"

export const ContinueLearningCourse = (): JSX.Element => {
  const t = useTranslations("components.custom.continue-learning")
  const format = useFormat()

  const { data, dataUpdatedAt } = useSuspenseQuery(currentCoursesQuery({ locale: getCurrentLocale() }))
  const opened = lastOpenedCourse(data.courses)

  if (opened) {
    const { course, openedAt } = opened

    return (
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <CourseCover
          aria-hidden
          className="w-full rounded-md border border-border sm:w-36"
          course={course}
          sizes="(min-width: 640px) 9rem, 100vw"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="text-body font-medium text-pretty text-foreground">{course.title}</h3>
            <p className="text-body-sm text-pretty text-muted-foreground">
              {course.next ? t("next", { lesson: course.next.title }) : t("finished")}
            </p>
          </div>
          <Progress className="gap-2 **:data-[slot=progress-indicator]:bg-ring" maxValue={course.lessons} value={course.completed}>
            <ProgressLabel className="text-spec font-normal text-muted-foreground">
              {t("progress", { completed: course.completed, opened: format.relativeTime(openedAt, dataUpdatedAt), total: course.lessons })}
            </ProgressLabel>
          </Progress>
        </div>
        <ContinueLearningAction course={course} />
      </div>
    )
  }

  return <ContinueLearningEmpty />
}
