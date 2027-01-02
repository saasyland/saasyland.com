import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, count, eq, sql } from "drizzle-orm"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { LESSON_PROGRESS } from "~/src/modules/lesson-progress/lesson-progress.constants"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import { lessonProgressZodSchemas } from "~/src/modules/lesson-progress/lesson-progress.zod"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"

export const getCompletedLessons = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .handler(async ({ context }) => {
    const [progress] = await db
      .select({
        completed: sql<number>`coalesce(sum(${lessonProgress.completedAt} is not null), 0)`,
        total: count(lesson.id),
      })
      .from(lesson)
      .innerJoin(course, and(eq(course.id, lesson.courseId), eq(course.status, COURSE.STATUS.PUBLISHED)))
      .leftJoin(lessonProgress, and(eq(lessonProgress.lessonId, lesson.id), eq(lessonProgress.userId, context.auth.user.id)))
      .where(eq(lesson.status, LESSON.STATUS.PUBLISHED))

    return lessonProgressZodSchemas.completedLessons.parse(progress)
  })

export const completedLessonsQuery = queryOptions({
  queryFn: () => getCompletedLessons(),
  queryKey: LESSON_PROGRESS.QUERY_KEYS.COMPLETED_LESSONS,
})
