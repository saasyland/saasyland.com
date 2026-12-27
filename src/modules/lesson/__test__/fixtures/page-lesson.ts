import type { Course } from "~/src/modules/course/course.types"
import { LESSON_ACCESS, LESSON_FORMAT } from "~/src/modules/lesson/lesson.constants"

export const pageLesson = ({
  overrides = {},
  slug,
}: {
  readonly overrides?: Partial<Course["pageLesson"]>
  readonly slug: string
}): Course["pageLesson"] => ({
  access: LESSON_ACCESS.PREVIEW,
  captioned: false,
  chapterId: "chapter",
  completed: false,
  durationMs: 1000,
  format: LESSON_FORMAT.VIDEO,
  id: slug,
  locked: false,
  positionMs: 0,
  recording: false,
  slug,
  summary: "",
  title: slug,
  ...overrides,
})
