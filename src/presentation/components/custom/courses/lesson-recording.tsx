import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { courseLessons } from "~/src/modules/course/course.utils"
import { lessonNumber } from "~/src/modules/lesson/lesson.utils"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { RecordingNow } from "~/src/presentation/components/custom/courses/recording-now"

export const LessonRecording = (): JSX.Element => {
  const t = useTranslations("pages.courses.lesson")
  const page = useLessonPage()

  return (
    <div className="flex flex-col items-center px-6 text-center">
      <p className="text-spec text-muted-foreground">
        {t("number", { number: lessonNumber({ lessons: courseLessons(page), slug: page.lesson.slug }) })}
      </p>
      <RecordingNow className="mt-4 text-title" />
      <p className="mt-3 max-w-[40ch] text-body text-balance text-muted-foreground">{t("noVideo")}</p>
    </div>
  )
}
