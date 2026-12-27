import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import type { Course } from "~/src/modules/course/course.types"
import { LESSON_ACCESS, LESSON_FORMAT, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { formatClock } from "~/src/lib/time/duration"

export const lessonFormValues = (lesson: Course["editorLesson"]): Lesson["lessonForm"] => ({
  access: lesson.access,
  description: lesson.description,
  keyMoments: lesson.keyMoments.map(({ label, seconds }, index) => ({
    at: formatClock(seconds * MILLISECONDS_PER_SECOND),
    id: String(index),
    label,
  })),
  slug: lesson.slug,
  status: lesson.status,
  summary: lesson.summary,
  title: lesson.title,
})

export const newLessonValues = (): Lesson["newLessonForm"] => ({
  access: LESSON_ACCESS.PAID,
  format: LESSON_FORMAT.VIDEO,
  slug: "",
  status: LESSON_STATUS.DRAFT,
  summary: {},
  title: {},
})
