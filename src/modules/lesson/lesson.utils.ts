import { ORDERING } from "~/src/modules/_core/constants/ordering"
import type { Course } from "~/src/modules/course/course.types"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import type { Video } from "~/src/modules/video/video.types"

import { totalOf } from "~/src/lib/collections/total"

export const lessonNumber = ({
  lessons,
  slug,
}: {
  readonly lessons: readonly Pick<Course["pageLesson"], "slug">[]
  readonly slug: Lesson["select"]["slug"]
}): number => lessons.findIndex((lesson) => lesson.slug === slug) + ORDERING.FIRST_POSITION

export const isBeingRecorded = ({
  durationMs,
  format,
}: Pick<Lesson["select"], "format"> & { readonly durationMs: Video["select"]["durationMs"] | null }): boolean =>
  format === LESSON.FORMAT.VIDEO && typeof durationMs !== "number"

export const isAvailable = (lesson: Pick<Course["pageLesson"], "locked" | "recording">): boolean => !lesson.locked && !lesson.recording

export const isPlayable = (lesson: Pick<Course["pageLesson"], "format" | "locked" | "recording">): boolean =>
  lesson.format === LESSON.FORMAT.VIDEO && isAvailable(lesson)

export const isFreePreview = (lesson: Pick<Course["pageLesson"], "access" | "recording">): boolean =>
  lesson.access === LESSON.ACCESS.PREVIEW && !lesson.recording

export const lessonTotals = (lessons: readonly Pick<Course["pageLesson"], "access" | "durationMs" | "recording">[]) => ({
  durationMs: totalOf({ rows: lessons, value: ({ durationMs }) => durationMs ?? 0 }),
  lessons: lessons.length,
  previews: lessons.filter((lesson) => isFreePreview(lesson)).length,
  recorded: lessons.filter(({ recording }) => !recording).length,
})

export const nextLessonToWatch = (lessons: readonly Course["pageLesson"][]): Course["pageLesson"] | undefined => {
  const available = lessons.filter((lesson) => isAvailable(lesson))
  const [firstAvailable] = available

  return available.find((lesson) => !lesson.completed) ?? firstAvailable
}

export const locateLesson = ({
  lessons,
  slug,
}: {
  readonly lessons: readonly Course["pageLesson"][]
  readonly slug: Lesson["select"]["slug"]
}) => {
  const index = lessons.findIndex((lesson) => lesson.slug === slug)

  return { lesson: lessons[index], next: lessons[index + 1], previous: lessons[index - 1] }
}
