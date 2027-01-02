import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { attachmentObjectKeys, removeAttachmentObjects } from "~/src/modules/lesson-attachment/lesson-attachment.server"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { removeUploadObjects, uploadObjects } from "~/src/modules/video-upload/video-upload.server"

export const deleteLesson = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: Lesson["lessonIdInput"]) => lessonZodSchemas.lessonIdInput.parse(input))
  .handler(async ({ data }) => {
    const lessons = eq(lesson.id, data.lessonId)
    const [objectKeys, uploads] = await Promise.all([attachmentObjectKeys(lessons), uploadObjects(lessons)])
    const row = foundRow(await db.delete(lesson).where(eq(lesson.id, data.lessonId)).returning({ id: lesson.id }))

    await Promise.all([removeAttachmentObjects(objectKeys), removeUploadObjects(uploads)])

    return row
  })

export const deleteLessonMutation = mutationOptions({
  mutationFn: (data: Lesson["lessonIdInput"]) => deleteLesson({ data }),
  mutationKey: LESSON.MUTATION_KEYS.DELETE,
})
