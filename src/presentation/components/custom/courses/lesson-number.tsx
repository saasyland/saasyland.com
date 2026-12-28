import type { JSX } from "react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Course } from "~/src/modules/course/course.types"
import { lessonNumber } from "~/src/modules/lesson/lesson.utils"

import { useFormat } from "~/src/hooks/intl/use-format"

interface LessonNumberProps {
  readonly lessons: readonly Pick<Course["pageLesson"], "slug">[]
  readonly slug: Course["pageLesson"]["slug"]
}

export const LessonNumber = ({ lessons, slug }: LessonNumberProps): JSX.Element => {
  const format = useFormat()

  return (
    <span aria-hidden className="text-muted-foreground tabular-nums" data-slot="lesson-number">
      {format.number(lessonNumber({ lessons, slug }), I18N.FORMATS.number.position)}
    </span>
  )
}
