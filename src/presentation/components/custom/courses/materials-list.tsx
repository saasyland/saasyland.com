import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { LESSON_SECTION_IDS } from "~/src/modules/lesson/lesson.constants"

import { useLessonPage } from "~/src/hooks/use-lesson-page"

import { MaterialItem } from "~/src/presentation/components/custom/courses/material-item"

export const MaterialsList = (): JSX.Element | undefined => {
  const t = useTranslations("pages.courses.lesson.materials")
  const { attachments } = useLessonPage().lesson

  if (attachments.length === 0) {
    return
  }

  return (
    <section aria-labelledby={LESSON_SECTION_IDS.MATERIALS} className="mt-10">
      <h2 className="text-title text-foreground" id={LESSON_SECTION_IDS.MATERIALS}>
        {t("title")}
      </h2>
      <ul className="mt-4 border-t border-border">
        {attachments.map((attachment) => (
          <MaterialItem attachment={attachment} key={attachment.id} />
        ))}
      </ul>
    </section>
  )
}
