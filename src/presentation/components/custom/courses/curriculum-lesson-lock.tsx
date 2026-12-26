import type { JSX } from "react"

import { Lock } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { Course } from "~/src/modules/course/course.types"

import { CURRICULUM_CLASSES } from "~/src/presentation/styles/classes/courses"

interface CurriculumLessonLockProps {
  readonly lesson: Pick<Course["pageLesson"], "completed" | "locked">
}

export const CurriculumLessonLock = ({ lesson }: CurriculumLessonLockProps): JSX.Element | undefined => {
  const t = useTranslations("pages.courses")

  if (lesson.completed) {
    return <span className="sr-only">{t("lesson.completed")}</span>
  }

  if (lesson.locked) {
    return <Lock aria-hidden className={cn(CURRICULUM_CLASSES.MARK_ICON, "size-3 text-muted-foreground")} strokeWidth={2.25} />
  }
}
