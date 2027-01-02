import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq, sql } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { removeCoverObjects } from "~/src/modules/course/course.server"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"

export const removeCourseCover = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: Course["courseIdInput"]) => courseZodSchemas.courseIdInput.parse(input))
  .handler(async ({ data: { courseId } }) => {
    const row = foundRow(await db.select({ cover: course.cover }).from(course).where(eq(course.id, courseId)).limit(1))

    await db
      .update(course)
      .set({ cover: sql`null` })
      .where(eq(course.id, courseId))
    await removeCoverObjects(row.cover)

    return { id: courseId }
  })

export const removeCourseCoverMutation = mutationOptions({
  mutationFn: (data: Course["courseIdInput"]) => removeCourseCover({ data }),
  mutationKey: COURSE.MUTATION_KEYS.REMOVE_COVER,
})
