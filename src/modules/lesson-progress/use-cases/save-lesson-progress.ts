import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq, sql } from "drizzle-orm"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { LESSON_PROGRESS } from "~/src/modules/lesson-progress/lesson-progress.constants"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import type { LessonProgress } from "~/src/modules/lesson-progress/lesson-progress.types"
import { lessonProgressZodSchemas } from "~/src/modules/lesson-progress/lesson-progress.zod"
import { hasLessonAccess } from "~/src/modules/lesson/lesson.access"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { viewerOf } from "~/src/modules/lesson/lesson.server"

export const saveLessonProgress = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([signedIn])
  .validator((input: LessonProgress["saveLessonProgress"]) => lessonProgressZodSchemas.saveLessonProgress.parse(input))
  .handler(async ({ context, data: { completed, lessonId, positionMs } }) => {
    const published = db
      .select({ access: lesson.access })
      .from(lesson)
      .where(and(eq(lesson.id, lessonId), eq(lesson.status, LESSON.STATUS.PUBLISHED)))
      .limit(1)
    const [rows, viewer] = await Promise.all([published, viewerOf(context.auth.user)])
    const { access } = foundRow(rows)

    if (hasLessonAccess({ access, viewer })) {
      await db
        .insert(lessonProgress)
        .values({ lessonId, positionMs, userId: context.auth.user.id, ...(completed && { completedAt: new Date() }) })
        .onConflictDoUpdate({
          set: { completedAt: sql`coalesce(${lessonProgress.completedAt}, excluded.completed_at)`, positionMs, updatedAt: new Date() },
          target: [lessonProgress.userId, lessonProgress.lessonId],
        })

      return { completed, lessonId }
    }

    throw new AppError(ERROR_CODES.FORBIDDEN)
  })

export const saveLessonProgressMutation = mutationOptions({
  mutationFn: (data: LessonProgress["saveLessonProgress"]) => saveLessonProgress({ data }),
  mutationKey: LESSON_PROGRESS.MUTATION_KEYS.SAVE,
})
