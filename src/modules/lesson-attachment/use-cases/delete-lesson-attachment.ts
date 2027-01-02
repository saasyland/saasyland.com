import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { removeAttachmentObjects } from "~/src/modules/lesson-attachment/lesson-attachment.server"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"

export const deleteLessonAttachment = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: LessonAttachment["attachmentIdInput"]) => lessonAttachmentZodSchemas.attachmentIdInput.parse(input))
  .handler(async ({ data }) => {
    const row = foundRow(
      await db
        .delete(lessonAttachment)
        .where(eq(lessonAttachment.id, data.attachmentId))
        .returning({ id: lessonAttachment.id, objectKey: lessonAttachment.objectKey }),
    )

    await removeAttachmentObjects(row.objectKey ? [row.objectKey] : [])

    return { id: row.id }
  })

export const deleteLessonAttachmentMutation = mutationOptions({
  mutationFn: (data: LessonAttachment["attachmentIdInput"]) => deleteLessonAttachment({ data }),
  mutationKey: LESSON_ATTACHMENT.MUTATION_KEYS.DELETE,
})
