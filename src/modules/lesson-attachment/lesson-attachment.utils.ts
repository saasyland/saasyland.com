import { LESSON_ATTACHMENT_KIND } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"

export const attachmentTarget = (row: Pick<LessonAttachment["select"], "contentType" | "kind" | "objectKey" | "sizeBytes" | "url">) =>
  lessonAttachmentZodSchemas.storedTarget.parse(row)

export const attachedLinks = (rows: readonly LessonAttachment["select"][]) =>
  rows.flatMap((row) => {
    const target = attachmentTarget(row)

    return target.kind === LESSON_ATTACHMENT_KIND.LINK ? [{ ...row, url: target.url }] : []
  })

export const fileObjectKeys = (rows: readonly LessonAttachment["select"][]): string[] =>
  rows.flatMap((row) => {
    const target = attachmentTarget(row)

    return target.kind === LESSON_ATTACHMENT_KIND.FILE ? [target.objectKey] : []
  })
