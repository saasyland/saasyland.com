import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { localizedTextZodSchemas } from "~/src/modules/_core/zod/localized-text"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import type { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { attachmentFileName, uploadEntries } from "~/src/modules/lesson-attachment/lesson-attachment.utils"

import { formatOfFile } from "~/src/lib/files/file-format"

import { ROUTES } from "~/src/routes"

const pagePath = (section: string): RegExp => new RegExp(String.raw`^${section}(?:/[\da-z-]+)*(?:#[\w-]+)?$`, "u")

const LINKED_SECTIONS: readonly RegExp[] = [pagePath(ROUTES.DOCS.INDEX)]

const isHttpsUrl = (value: string): boolean => URL.canParse(value) && new URL(value).protocol === LESSON_ATTACHMENT.HTTPS_PROTOCOL

const attachmentIdInput = zod.object({
  attachmentId: fieldsZodSchemas.id,
})

const linkField = zod
  .string()
  .trim()
  .max(LESSON_ATTACHMENT.URL_MAX_LENGTH, { error: "urlInvalid" })
  .refine((value) => LINKED_SECTIONS.some((section) => section.test(value)) || isHttpsUrl(value), { error: "urlInvalid" })

const fileField = fieldsZodSchemas.requiredFile
  .max(LESSON_ATTACHMENT.MAX_MEGABYTES * FILE_SIZE.BYTES_PER_MEGABYTE, { error: "fileTooLarge" })
  .transform((file, context) => {
    const format = formatOfFile({ formats: LESSON_ATTACHMENT.FORMATS, name: file.name })
    if (format) {
      return { contentType: format.contentType, file, fileName: attachmentFileName(file.name) }
    }

    context.addIssue({ code: "custom", input: file, message: "fileTypeUnsupported" })

    return zod.NEVER
  })

const titleForm = zod.object({ title: localizedTextZodSchemas.localizedText } satisfies ColumnFields<typeof lessonAttachment>)

const fileForm = titleForm.extend({ file: fileField })

const linkForm = titleForm.extend({ url: linkField } satisfies ColumnFields<typeof lessonAttachment>)

const ofLesson = zod.object({ lessonId: fieldsZodSchemas.id } satisfies ColumnFields<typeof lessonAttachment>)

const createLessonAttachment = linkForm.extend(ofLesson.shape)

const reorderLessonAttachments = ofLesson.extend({ attachmentIds: zod.array(fieldsZodSchemas.id) })

const signedDownload = zod
  .object({ contentType: zod.string() } satisfies ColumnFields<typeof lessonAttachment>)
  .extend({ attachmentId: zod.string(), expires: zod.string(), fileName: zod.string(), signature: zod.string() })

const storedTarget = zod.discriminatedUnion("kind", [
  zod.object({
    contentType: zod.string(),
    kind: zod.literal(LESSON_ATTACHMENT.KIND.FILE),
    objectKey: zod.string(),
    sizeBytes: zod.int(),
  } satisfies ColumnFields<typeof lessonAttachment>),
  zod.object({
    kind: zod.literal(LESSON_ATTACHMENT.KIND.LINK),
    url: zod.string(),
  } satisfies ColumnFields<typeof lessonAttachment>),
])

const updateLessonAttachment = titleForm
  .extend(attachmentIdInput.shape)
  .extend({ url: linkField.exactOptional() } satisfies ColumnFields<typeof lessonAttachment>)

const uploadLessonAttachment = zod
  .instanceof(FormData)
  .transform((form) => uploadEntries({ form, locales: I18N.SUPPORTED_LOCALES }))
  .pipe(fileForm.extend(ofLesson.shape))

export const lessonAttachmentZodSchemas = {
  attachmentIdInput,
  createLessonAttachment,
  fileForm,
  linkForm,
  reorderLessonAttachments,
  signedDownload,
  storedTarget,
  titleForm,
  updateLessonAttachment,
  uploadLessonAttachment,
}
