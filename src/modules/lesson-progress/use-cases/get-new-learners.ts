import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq, exists, gte, lt } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { countWhere } from "~/src/integrations/drizzle-orm/drizzle.aggregates"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { LESSON_PROGRESS_QUERY_KEYS } from "~/src/modules/lesson-progress/lesson-progress.constants"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import type { LessonProgress } from "~/src/modules/lesson-progress/lesson-progress.types"
import { lessonProgressZodSchemas } from "~/src/modules/lesson-progress/lesson-progress.zod"
import { LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { user } from "~/src/modules/user/user.schema"

export const getNewLearners = createServerFn({ method: "GET" })
  .middleware([authorized({ course: ["read"] })])
  .validator((input: LessonProgress["getNewLearners"]) => lessonProgressZodSchemas.getNewLearners.parse(input))
  .handler(async ({ data }) => {
    const now = new Date()
    const { since } = timeSeries({ now, range: data.period })
    const previousSince = previousTimeSeries({ now, range: data.period }).since
    const startedLearning = db
      .select({ userId: lessonProgress.userId })
      .from(lessonProgress)
      .innerJoin(lesson, and(eq(lesson.id, lessonProgress.lessonId), eq(lesson.status, LESSON_STATUS.PUBLISHED)))
      .where(eq(lessonProgress.userId, user.id))
    const totals = await db
      .select({ current: countWhere(gte(user.createdAt, since)), previous: countWhere(lt(user.createdAt, since)) })
      .from(user)
      .where(and(gte(user.createdAt, previousSince), exists(startedLearning)))

    return {
      current: totals.reduce((sum, row) => sum + row.current, 0),
      previous: totals.reduce((sum, row) => sum + row.previous, 0),
    }
  })

export const newLearnersQuery = (input: LessonProgress["getNewLearners"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof getNewLearners>>>({
    queryFn: () => getNewLearners({ data: input }),
    queryKey: [...LESSON_PROGRESS_QUERY_KEYS.NEW_LEARNERS, lessonProgressZodSchemas.getNewLearners.parse(input)],
  })
