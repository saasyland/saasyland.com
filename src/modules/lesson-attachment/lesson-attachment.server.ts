import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { type SQL, eq } from "drizzle-orm"

import { deleteObjectsOfDeletedRows } from "~/src/integrations/cloudflare-r2/r2.utils"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { lesson } from "~/src/modules/lesson/lesson.schema"

export const attachmentTarget = (row: Pick<LessonAttachment["select"], "contentType" | "kind" | "objectKey" | "sizeBytes" | "url">) =>
  lessonAttachmentZodSchemas.storedTarget.parse(row)

export const attachedLinks = (rows: readonly LessonAttachment["select"][]) =>
  rows.flatMap((row) => {
    const target = attachmentTarget(row)

    return target.kind === LESSON_ATTACHMENT.KIND.LINK ? [{ ...row, url: target.url }] : []
  })

export const fileObjectKeys = (rows: readonly LessonAttachment["select"][]): string[] =>
  rows.flatMap((row) => {
    const target = attachmentTarget(row)

    return target.kind === LESSON_ATTACHMENT.KIND.FILE ? [target.objectKey] : []
  })

export const attachmentObjectKeys = async (lessons: SQL): Promise<string[]> => {
  const rows = await db
    .select({ objectKey: lessonAttachment.objectKey })
    .from(lessonAttachment)
    .innerJoin(lesson, eq(lesson.id, lessonAttachment.lessonId))
    .where(lessons)

  return rows.flatMap(({ objectKey }) => objectKey ?? [])
}

export const removeAttachmentObjects = (keys: readonly string[]): Promise<void> => deleteObjectsOfDeletedRows({ bucket: env.MEDIA, keys })
