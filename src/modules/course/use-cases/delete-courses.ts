import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { inArray } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { removeCoverObjects } from "~/src/modules/course/course.server"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { attachmentObjectKeys, removeAttachmentObjects } from "~/src/modules/lesson-attachment/lesson-attachment.server"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { removeUploadObjects, uploadObjects } from "~/src/modules/video-upload/video-upload.server"

export const deleteCourses = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["delete"] })])
  .validator((input: Course["deleteCourses"]) => courseZodSchemas.deleteCourses.parse(input))
  .handler(async ({ data: { courseIds } }) => {
    const lessons = inArray(lesson.courseId, courseIds)
    const [objectKeys, uploads] = await Promise.all([attachmentObjectKeys(lessons), uploadObjects(lessons)])
    const rows = await db.delete(course).where(inArray(course.id, courseIds)).returning({ cover: course.cover, id: course.id })

    foundRow(rows)

    await Promise.all([
      removeAttachmentObjects(objectKeys),
      removeUploadObjects(uploads),
      ...rows.map(({ cover }) => removeCoverObjects(cover)),
    ])

    return { ids: rows.map(({ id }) => id) }
  })

export const deleteCoursesMutation = mutationOptions({
  mutationFn: (data: Course["deleteCourses"]) => deleteCourses({ data }),
  mutationKey: COURSE.MUTATION_KEYS.DELETE,
})
