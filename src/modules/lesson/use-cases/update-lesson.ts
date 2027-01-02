import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { saveUnique } from "~/src/integrations/drizzle-orm/drizzle.errors"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"

export const updateLesson = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: Lesson["updateLesson"]) => lessonZodSchemas.updateLesson.parse(input))
  .handler(async ({ data }) => {
    const { lessonId, ...fields } = data

    return foundRow(await saveUnique(() => db.update(lesson).set(fields).where(eq(lesson.id, lessonId)).returning({ id: lesson.id })))
  })

export const updateLessonMutation = mutationOptions({
  mutationFn: (data: Lesson["updateLesson"]) => updateLesson({ data }),
  mutationKey: LESSON.MUTATION_KEYS.UPDATE,
})
