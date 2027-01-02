import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { saveUnique } from "~/src/integrations/drizzle-orm/drizzle.errors"

import { HTTP } from "~/src/modules/_core/constants/http"
import { nextPosition } from "~/src/modules/_core/utils/ordering"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"

export const createLesson = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: Lesson["createLesson"]) => lessonZodSchemas.createLesson.parse(input))
  .handler(async ({ data }) => {
    const [chapters, siblings] = await db.batch([
      db.select({ courseId: chapter.courseId }).from(chapter).where(eq(chapter.id, data.chapterId)),
      db.select({ position: lesson.position }).from(lesson).where(eq(lesson.chapterId, data.chapterId)),
    ])

    const { courseId } = foundRow(chapters)

    return saveUnique(() =>
      db
        .insert(lesson)
        .values({ ...data, courseId, id: v7(), position: nextPosition(siblings) })
        .returning({ id: lesson.id })
        .get(),
    )
  })

export const createLessonMutation = mutationOptions({
  mutationFn: (data: Lesson["createLesson"]) => createLesson({ data }),
  mutationKey: LESSON.MUTATION_KEYS.CREATE,
})
