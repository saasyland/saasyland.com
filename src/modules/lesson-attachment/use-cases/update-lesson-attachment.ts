import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"

export const updateLessonAttachment = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: LessonAttachment["updateLessonAttachment"]) => lessonAttachmentZodSchemas.updateLessonAttachment.parse(input))
  .handler(async ({ data: { attachmentId, ...changes } }) => {
    const linkOnly = "url" in changes ? [eq(lessonAttachment.kind, LESSON_ATTACHMENT.KIND.LINK)] : []

    const rows = await db
      .update(lessonAttachment)
      .set(changes)
      .where(and(eq(lessonAttachment.id, attachmentId), ...linkOnly))
      .returning({ id: lessonAttachment.id })

    return foundRow(rows)
  })

export const updateLessonAttachmentMutation = mutationOptions({
  mutationFn: (data: LessonAttachment["updateLessonAttachment"]) => updateLessonAttachment({ data }),
  mutationKey: LESSON_ATTACHMENT.MUTATION_KEYS.UPDATE,
})
