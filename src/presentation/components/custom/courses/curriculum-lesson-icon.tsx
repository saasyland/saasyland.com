import type { JSX } from "react"

import { Check, FileText, Play } from "lucide-react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { Course } from "~/src/modules/course/course.types"
import { isAvailable } from "~/src/modules/course/course.utils"
import { LESSON_FORMAT } from "~/src/modules/lesson/lesson.constants"

import { CURRICULUM_CLASSES } from "~/src/presentation/styles/classes/courses"

export const CurriculumLessonIcon = ({ lesson }: { readonly lesson: Course["pageLesson"] }): JSX.Element => {
  if (lesson.completed) {
    return <Check aria-hidden className={cn(CURRICULUM_CLASSES.MARK_ICON, "size-3.5 text-ring")} strokeWidth={2.5} />
  }

  if (lesson.format === LESSON_FORMAT.TEXT) {
    return (
      <FileText
        aria-hidden
        className={cn(CURRICULUM_CLASSES.MARK_ICON, "size-3", { "text-muted-foreground": lesson.locked, "text-ring": !lesson.locked })}
      />
    )
  }

  if (isAvailable(lesson)) {
    return <Play aria-hidden className={cn(CURRICULUM_CLASSES.MARK_ICON, "size-3 fill-current text-ring")} strokeWidth={0} />
  }

  return (
    <Play
      aria-hidden
      className={cn(CURRICULUM_CLASSES.MARK_ICON, "size-3 text-muted-foreground")}
      data-slot="lesson-recording"
      strokeWidth={2}
    />
  )
}
