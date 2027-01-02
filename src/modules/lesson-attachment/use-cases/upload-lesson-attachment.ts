import { env } from "cloudflare:workers"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { nextPosition } from "~/src/modules/_core/utils/ordering"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { attachmentObjectKey } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

import { attemptAsync } from "~/src/lib/errors/result"

export const uploadLessonAttachment = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([
    withRateLimit({ ...LESSON_ATTACHMENT.UPLOAD_RATE_LIMIT, mutationKey: LESSON_ATTACHMENT.MUTATION_KEYS.UPLOAD }),
    authorized({ course: ["update"] }),
  ])
  .validator((input: LessonAttachment["uploadLessonAttachment"]) => lessonAttachmentZodSchemas.uploadLessonAttachment.parse(input))
  .handler(async ({ data: { file, lessonId, title } }) => {
    const [lessons, siblings] = await db.batch([
      db.select({ id: lesson.id }).from(lesson).where(eq(lesson.id, lessonId)),
      db.select({ position: lessonAttachment.position }).from(lessonAttachment).where(eq(lessonAttachment.lessonId, lessonId)),
    ])

    foundRow(lessons)

    const id = v7()
    const objectKey = attachmentObjectKey({ attachmentId: id, fileName: file.fileName })

    const row = await db
      .insert(lessonAttachment)
      .values({
        contentType: file.contentType,
        id,
        kind: LESSON_ATTACHMENT.KIND.FILE,
        lessonId,
        objectKey,
        position: nextPosition(siblings),
        sizeBytes: file.file.size,
        title,
      })
      .returning({ id: lessonAttachment.id })
      .get()

    const stored = await attemptAsync(() => env.MEDIA.put(objectKey, file.file, { httpMetadata: { contentType: file.contentType } }))

    if (stored.ok) {
      return row
    }

    await db.delete(lessonAttachment).where(eq(lessonAttachment.id, id))
    throw stored.error
  })

export const uploadLessonAttachmentMutation = mutationOptions({
  mutationFn: (data: LessonAttachment["uploadLessonAttachment"]) => uploadLessonAttachment({ data }),
  mutationKey: LESSON_ATTACHMENT.MUTATION_KEYS.UPLOAD,
})
