import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { localize } from "~/src/modules/_core/utils/localized-text"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { lessonTitleQuery } from "~/src/modules/lesson/use-cases/get-lesson-title"

export const OpenedLessonName = ({ lessonId }: { readonly lessonId: Lesson["select"]["id"] }): JSX.Element | undefined => {
  const { title } = useSuspenseQuery(lessonTitleQuery({ lessonId })).data

  if (title) {
    const locale = getCurrentLocale()

    return (
      <span className="flex flex-col items-end">
        <span className="text-foreground">{localize({ locale, text: title.lesson })}</span>
        <span className="text-spec text-muted-foreground">{localize({ locale, text: title.course })}</span>
      </span>
    )
  }
}
