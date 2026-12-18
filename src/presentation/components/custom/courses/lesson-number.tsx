import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { lessonNumber } from "~/src/modules/course/course.utils"

interface LessonNumberProps {
  readonly lessons: readonly Pick<Course["pageLesson"], "slug">[]
  readonly slug: string
}

export const LessonNumber = ({ lessons, slug }: LessonNumberProps): JSX.Element => {
  const format = useFormatter()

  return (
    <span aria-hidden className="text-muted-foreground tabular-nums" data-slot="lesson-number">
      {format.number(lessonNumber({ lessons, slug }), "position")}
    </span>
  )
}
