import type * as zod from "zod"

import type { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import type { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"

export interface LessonAttachment {
  select: typeof lessonAttachment.$inferSelect
  insert: typeof lessonAttachment.$inferInsert
  fileForm: Omit<zod.input<typeof lessonAttachmentZodSchemas.fileForm>, "file"> & { file?: File }
  attachmentIdInput: zod.input<typeof lessonAttachmentZodSchemas.attachmentIdInput>
  createLessonAttachment: zod.input<typeof lessonAttachmentZodSchemas.createLessonAttachment>
  linkForm: zod.input<typeof lessonAttachmentZodSchemas.linkForm>
  reorderLessonAttachments: zod.input<typeof lessonAttachmentZodSchemas.reorderLessonAttachments>
  signedDownload: zod.output<typeof lessonAttachmentZodSchemas.signedDownload>
  storedTarget: zod.output<typeof lessonAttachmentZodSchemas.storedTarget>
  titleForm: zod.input<typeof lessonAttachmentZodSchemas.titleForm>
  updateLessonAttachment: zod.input<typeof lessonAttachmentZodSchemas.updateLessonAttachment>
  uploadLessonAttachment: zod.input<typeof lessonAttachmentZodSchemas.uploadLessonAttachment>
}
