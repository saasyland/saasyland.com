import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { ORDERING } from "~/src/modules/_core/constants/ordering"
import { AppError } from "~/src/modules/_core/utils/errors"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { COURSE } from "~/src/modules/course/course.constants"
import { withoutDeletedRows } from "~/src/modules/course/course.curriculum"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { lesson } from "~/src/modules/lesson/lesson.schema"

const placeOf = (...parts: readonly (number | string)[]): string => parts.join(" ")

const sameIds = ({
  stored,
  wanted,
}: {
  readonly stored: readonly { readonly id: string }[]
  readonly wanted: readonly string[]
}): boolean => {
  const ids = new Set(wanted)

  return stored.length === wanted.length && ids.size === wanted.length && stored.every(({ id }) => ids.has(id))
}

export const reorderCurriculum = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: Course["reorderCurriculum"]) => courseZodSchemas.reorderCurriculum.parse(input))
  .handler(async ({ data: { chapters, courseId } }) => {
    const [storedChapters, storedLessons] = await db.batch([
      db.select({ id: chapter.id, position: chapter.position }).from(chapter).where(eq(chapter.courseId, courseId)),
      db
        .select({ chapterId: lesson.chapterId, id: lesson.id, position: lesson.position })
        .from(lesson)
        .where(eq(lesson.courseId, courseId)),
    ])

    foundRow(storedChapters)

    const order = withoutDeletedRows({ chapters: storedChapters, lessons: storedLessons, order: chapters })
    const chapterIds = order.map(({ chapterId }) => chapterId)
    const lessonIds = order.flatMap((entry) => entry.lessonIds)

    if (sameIds({ stored: storedChapters, wanted: chapterIds }) && sameIds({ stored: storedLessons, wanted: lessonIds })) {
      const storedChapterPlaces = new Set(storedChapters.map(({ id, position }) => placeOf(id, position)))
      const storedLessonPlaces = new Set(storedLessons.map(({ chapterId, id, position }) => placeOf(id, position, chapterId)))

      const chapterWrites = order
        .map(({ chapterId }, index) => ({ chapterId, position: index + ORDERING.FIRST_POSITION }))
        .filter(({ chapterId, position }) => !storedChapterPlaces.has(placeOf(chapterId, position)))
        .map(({ chapterId, position }) => db.update(chapter).set({ position }).where(eq(chapter.id, chapterId)))

      const lessonWrites = order
        .flatMap((entry) =>
          entry.lessonIds.map((lessonId, index) => ({ chapterId: entry.chapterId, lessonId, position: index + ORDERING.FIRST_POSITION })),
        )
        .filter(({ chapterId, lessonId, position }) => !storedLessonPlaces.has(placeOf(lessonId, position, chapterId)))
        .map(({ chapterId, lessonId, position }) => db.update(lesson).set({ chapterId, position }).where(eq(lesson.id, lessonId)))

      const [first, ...rest] = [...chapterWrites, ...lessonWrites]

      if (first) {
        await db.batch([first, ...rest])
      }

      return { courseId, moved: chapterWrites.length + lessonWrites.length }
    }

    throw new AppError(ERROR_CODES.CONFLICT)
  })

export const reorderCurriculumMutation = mutationOptions({
  mutationFn: (data: Course["reorderCurriculum"]) => reorderCurriculum({ data }),
  mutationKey: COURSE.MUTATION_KEYS.REORDER_CURRICULUM,
})
