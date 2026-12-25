import { env } from "cloudflare:workers"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { SECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import { nextPosition } from "~/src/modules/_core/utils/ordering"
import { foundRow } from "~/src/modules/_core/utils/rows"
import {
  LESSON_ATTACHMENT_KIND,
  LESSON_ATTACHMENT_MUTATION_KEYS,
  LESSON_ATTACHMENT_UPLOADS_PER_MINUTE,
} from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { attachmentObjectKey } from "~/src/modules/lesson-attachment/lesson-attachment.files"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { lesson } from "~/src/modules/lesson/lesson.schema"

import { attemptAsync } from "~/src/lib/result"

const UPLOAD_RATE_LIMIT = { max: LESSON_ATTACHMENT_UPLOADS_PER_MINUTE, window: SECONDS_PER_MINUTE } as const

export const uploadLessonAttachment = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...UPLOAD_RATE_LIMIT, kind: "upload-lesson-attachment" }), authorized({ course: ["update"] })])
  .validator((input: LessonAttachment["uploadLessonAttachment"]) => lessonAttachmentZodSchemas.uploadLessonAttachment.parse(input))
  .handler(async ({ data: { file, lessonId, title } }) => {
    foundRow(await db.select({ id: lesson.id }).from(lesson).where(eq(lesson.id, lessonId)).limit(1))

    const siblings = await db
      .select({ position: lessonAttachment.position })
      .from(lessonAttachment)
      .where(eq(lessonAttachment.lessonId, lessonId))
    const id = v7()
    const objectKey = attachmentObjectKey({ attachmentId: id, fileName: file.fileName })

    const row = await db
      .insert(lessonAttachment)
      .values({
        contentType: file.contentType,
        id,
        kind: LESSON_ATTACHMENT_KIND.FILE,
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
  mutationKey: LESSON_ATTACHMENT_MUTATION_KEYS.UPLOAD,
})
