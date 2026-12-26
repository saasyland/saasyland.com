import type { JSX } from "react"

import { FileText, Lock, Play } from "lucide-react"

import type { Course } from "~/src/modules/course/course.types"
import { LESSON_FORMAT } from "~/src/modules/lesson/lesson.constants"

export const LessonIcon = ({ lesson }: { readonly lesson: Course["showcase"][number]["lessons"][number] }): JSX.Element => {
  if (lesson.locked) {
    return <Lock aria-hidden className="size-3 text-muted-foreground" strokeWidth={2.25} />
  }

  if (lesson.recording) {
    return <Play aria-hidden className="size-3 text-muted-foreground" strokeWidth={2} />
  }

  if (lesson.format === LESSON_FORMAT.TEXT) {
    return <FileText aria-hidden className="size-3 text-ring" />
  }

  return <Play aria-hidden className="size-3 fill-current text-ring" strokeWidth={0} />
}
