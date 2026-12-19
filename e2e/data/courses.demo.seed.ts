import { and, asc, eq } from "drizzle-orm"

import { MILLISECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { COURSE_STATUS } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import { LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"

import { DEMO_PEOPLE, type DemoSeed, daysBefore } from "~/e2e/data/demo"

const DAYS_BETWEEN_LESSONS = 2

const WATCHED_MINUTES = 4

const DEMO_PROGRESS = [
  { completed: 7, isWatching: true, learner: DEMO_PEOPLE.MAYA_CHEN },
  { completed: 3, isWatching: false, learner: DEMO_PEOPLE.JONAS_WEBER },
  { completed: 2, isWatching: true, learner: DEMO_PEOPLE.SOFIA_ROSSI },
  { completed: 1, isWatching: false, learner: DEMO_PEOPLE.LIAM_OBRIEN },
  { completed: 4, isWatching: true, learner: DEMO_PEOPLE.HANNAH_SCHMIDT },
  { completed: 2, isWatching: false, learner: DEMO_PEOPLE.WEI_CHEN },
  { completed: 5, isWatching: true, learner: DEMO_PEOPLE.OLENA_KOVALENKO },
  { completed: 1, isWatching: false, learner: DEMO_PEOPLE.EMMA_LARSEN },
  { completed: 3, isWatching: true, learner: DEMO_PEOPLE.YUKI_TANAKA },
  { completed: 2, isWatching: false, learner: DEMO_PEOPLE.AMARA_MENSAH },
  { completed: 1, isWatching: true, learner: DEMO_PEOPLE.CHLOE_BERNARD },
  { completed: 2, isWatching: false, learner: DEMO_PEOPLE.ARJUN_MEHTA },
  { completed: 1, isWatching: false, learner: DEMO_PEOPLE.JULIA_KOWALSKA },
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
  const rows = DEMO_PROGRESS.flatMap(({ completed, isWatching, learner: { daysAgo, id: userId } }) => {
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
