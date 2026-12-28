import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { localize } from "~/src/modules/_core/utils/localized-text"
import type { LessonProgress } from "~/src/modules/lesson-progress/lesson-progress.types"

import { Progress } from "~/src/presentation/components/shadcn/progress"

export const CourseCompletion = ({ course }: { readonly course: LessonProgress["courseProgress"] }): JSX.Element => {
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
