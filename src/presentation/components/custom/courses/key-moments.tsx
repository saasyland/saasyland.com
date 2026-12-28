import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { isPlayable } from "~/src/modules/lesson/lesson.utils"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { KeyMomentsList } from "~/src/presentation/components/custom/courses/key-moments-list"
import { KeyMomentsSeekable } from "~/src/presentation/components/custom/courses/key-moments-seekable"

export const KeyMoments = (): JSX.Element | undefined => {
  const t = useTranslations("pages.courses.lesson")
  const { lesson } = useLessonPage()

  if (lesson.keyMoments.length === 0) {
    return
  }

  return (
    <section aria-labelledby={LESSON.SECTION_IDS.KEY_MOMENTS} className="mt-10">
      <h2 className="text-title text-foreground" id={LESSON.SECTION_IDS.KEY_MOMENTS}>
        {t("keyMoments")}
      </h2>
      {isPlayable(lesson) ? <KeyMomentsSeekable /> : <KeyMomentsList />}
    </section>
  )
}
