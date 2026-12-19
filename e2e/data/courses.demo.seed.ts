import { and, asc, eq } from "drizzle-orm"

import { MILLISECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { COURSE_STATUS } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import { LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"

import { type DemoSeed, daysBefore, demoPerson } from "~/e2e/data/demo"

const DAYS_BETWEEN_LESSONS = 2

const WATCHED_MINUTES = 4

const DEMO_PROGRESS = [
  { completed: 7, isWatching: true, name: "Maya Chen" },
  { completed: 3, isWatching: false, name: "Jonas Weber" },
  { completed: 2, isWatching: true, name: "Sofia Rossi" },
  { completed: 1, isWatching: false, name: "Liam O'Brien" },
  { completed: 4, isWatching: true, name: "Hannah Schmidt" },
  { completed: 2, isWatching: false, name: "Wei Chen" },
  { completed: 5, isWatching: true, name: "Olena Kovalenko" },
  { completed: 1, isWatching: false, name: "Emma Larsen" },
  { completed: 3, isWatching: true, name: "Yuki Tanaka" },
  { completed: 2, isWatching: false, name: "Amara Mensah" },
  { completed: 1, isWatching: true, name: "Chloé Bernard" },
  { completed: 2, isWatching: false, name: "Arjun Mehta" },
  { completed: 1, isWatching: false, name: "Julia Kowalska" },
] as const

const lessonDay = ({ daysAgo, index }: { readonly daysAgo: number; readonly index: number }): number =>
  Math.max(0, daysAgo - (index + 1) * DAYS_BETWEEN_LESSONS)

export const seedDemoProgress: DemoSeed = async (now) => {
  const { db } = await import("~/src/integrations/drizzle-orm/drizzle.database")
  const lessons = await db
    .select({ id: lesson.id })
    .from(lesson)
    .innerJoin(chapter, eq(chapter.id, lesson.chapterId))
    .innerJoin(course, eq(course.id, lesson.courseId))
    .where(and(eq(lesson.status, LESSON_STATUS.PUBLISHED), eq(course.status, COURSE_STATUS.PUBLISHED)))
    .orderBy(asc(course.position), asc(chapter.position), asc(lesson.position))
  const rows = DEMO_PROGRESS.flatMap(({ completed, isWatching, name }) => {
    const { daysAgo, id: userId } = demoPerson(name)
    const watched = isWatching ? 1 : 0

    return lessons.slice(0, completed + watched).map(({ id: lessonId }, index) => {
      const updatedAt = daysBefore({ days: lessonDay({ daysAgo, index }), now })

      if (index < completed) {
        return { completedAt: updatedAt, lessonId, positionMs: 0, updatedAt, userId }
      }

      return { completedAt: null, lessonId, positionMs: WATCHED_MINUTES * MILLISECONDS_PER_MINUTE, updatedAt, userId }
    })
  })

  await Promise.all(
    rows.map(async (row) => {
      await db
        .insert(lessonProgress)
        .values(row)
        .onConflictDoUpdate({
          set: { completedAt: row.completedAt, positionMs: row.positionMs, updatedAt: row.updatedAt },
          target: [lessonProgress.userId, lessonProgress.lessonId],
        })
    }),
  )

  return `Demo lesson progress of ${String(DEMO_PROGRESS.length)} learners: ${String(rows.length)} lessons`
}
