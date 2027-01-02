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
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { lesson } from "~/src/modules/lesson/lesson.schema"

export const createLessonAttachment = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: LessonAttachment["createLessonAttachment"]) => lessonAttachmentZodSchemas.createLessonAttachment.parse(input))
  .handler(async ({ data: { lessonId, title, url } }) => {
    const [lessons, siblings] = await db.batch([
      db.select({ id: lesson.id }).from(lesson).where(eq(lesson.id, lessonId)),
      db.select({ position: lessonAttachment.position }).from(lessonAttachment).where(eq(lessonAttachment.lessonId, lessonId)),
    ])

    foundRow(lessons)

    return db
      .insert(lessonAttachment)
      .values({ id: v7(), kind: LESSON_ATTACHMENT.KIND.LINK, lessonId, position: nextPosition(siblings), title, url })
      .returning({ id: lessonAttachment.id })
      .get()
  })

export const createLessonAttachmentMutation = mutationOptions({
  mutationFn: (data: LessonAttachment["createLessonAttachment"]) => createLessonAttachment({ data }),
  mutationKey: LESSON_ATTACHMENT.MUTATION_KEYS.CREATE,
})
