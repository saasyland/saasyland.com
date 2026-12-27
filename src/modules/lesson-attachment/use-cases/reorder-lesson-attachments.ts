import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { asc, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { FIRST_POSITION } from "~/src/modules/_core/constants/ordering"
import { AppError } from "~/src/modules/_core/utils/errors"
import { itemsInOrder } from "~/src/modules/_core/utils/ordering"
import { LESSON_ATTACHMENT_MUTATION_KEYS } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"

export const reorderLessonAttachments = createServerFn({ method: "POST" })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: LessonAttachment["reorderLessonAttachments"]) => lessonAttachmentZodSchemas.reorderLessonAttachments.parse(input))
  .handler(async ({ data: { attachmentIds, lessonId } }) => {
    const stored = await db
      .select({ id: lessonAttachment.id, position: lessonAttachment.position })
      .from(lessonAttachment)
      .where(eq(lessonAttachment.lessonId, lessonId))
      .orderBy(asc(lessonAttachment.position), asc(lessonAttachment.id))

    if (stored.length === 0) {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    const [first, ...rest] = itemsInOrder({ ids: attachmentIds, items: stored })
      .map(({ id, position }, index) => ({ id, place: index + FIRST_POSITION, position }))
      .filter(({ place, position }) => place !== position)
      .map(({ id, place }) => db.update(lessonAttachment).set({ position: place }).where(eq(lessonAttachment.id, id)))

    if (first) {
      await db.batch([first, ...rest])
    }

    return { lessonId }
  })

export const reorderLessonAttachmentsMutation = mutationOptions({
  mutationFn: (data: LessonAttachment["reorderLessonAttachments"]) => reorderLessonAttachments({ data }),
  mutationKey: LESSON_ATTACHMENT_MUTATION_KEYS.REORDER,
})
