import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"

import { Progress, ProgressLabel } from "~/src/presentation/components/shadcn/progress"

interface CourseCardProgressProps {
  readonly course: Pick<Course["catalogueCourse"], "completed" | "lessons">
}

export const CourseCardProgress = ({ course }: CourseCardProgressProps): JSX.Element | undefined => {
  const t = useTranslations("pages.courses.catalogue")

  if (course.completed === 0) {
    return
  }

  return (
    <Progress className="mt-5 **:data-[slot=progress-indicator]:bg-ring" maxValue={course.lessons} value={course.completed}>
      <ProgressLabel className="text-spec text-muted-foreground">
        {t("progress", { completed: course.completed, total: course.lessons })}
      </ProgressLabel>
    </Progress>
  )
}
