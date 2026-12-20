import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { localize } from "~/src/modules/_core/utils/localized-text"
import type { CourseProgressRow } from "~/src/modules/lesson-progress/use-cases/get-course-progress"

import { Progress } from "~/src/presentation/components/shadcn/progress"

export const CourseCompletion = ({ course }: { readonly course: CourseProgressRow }): JSX.Element => {
  const t = useTranslations("dashboard.courses.progress")

  if (course.learners === 0) {
    return <span className="text-spec text-muted-foreground">{t("noLearners")}</span>
  }

  return (
    <Progress
      aria-label={t("completion", { course: localize({ locale: getCurrentLocale(), text: course.title }) })}
      className="**:data-[slot=progress-indicator]:bg-ring"
      maxValue={course.lessons * course.learners}
      value={course.completedLessons}
    />
  )
}
