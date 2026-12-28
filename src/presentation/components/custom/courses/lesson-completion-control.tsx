import type { JSX } from "react"

import { Check } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"
import { useLessonProgress } from "~/src/hooks/courses/use-lesson-progress"

import { Button } from "~/src/presentation/components/shadcn/button"

export const LessonCompletionControl = (): JSX.Element => {
  const t = useTranslations("pages.courses.lesson")
  const { lesson } = useLessonPage()

  const { onComplete } = useLessonProgress({ enabled: true, lessonId: lesson.id })

  if (lesson.completed) {
    return (
      <p className="inline-flex h-8 items-center gap-2 text-spec text-ring">
        <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
        {t("completed")}
      </p>
    )
  }

  return (
    <Button onPress={onComplete} size="sm" variant="outline">
      <Check aria-hidden className="size-3.5" />
      {t("markComplete")}
    </Button>
  )
}
