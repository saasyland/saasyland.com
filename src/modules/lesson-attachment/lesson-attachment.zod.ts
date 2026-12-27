import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { MIN_FIELD_LENGTH } from "~/src/modules/_core/constants/zod-fields"
import { localizedTextSchema } from "~/src/modules/_core/utils/localized-text"
import { idField } from "~/src/modules/_core/utils/zod-fields"
import {
  HTTPS_PROTOCOL,
  LESSON_ATTACHMENT_FORMATS,
  LESSON_ATTACHMENT_KIND,
  LESSON_ATTACHMENT_MAX_BYTES,
  LESSON_ATTACHMENT_URL_MAX_LENGTH,
} from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { attachmentFileName, uploadEntries } from "~/src/modules/lesson-attachment/lesson-attachment.files"

import { formatOfFile } from "~/src/lib/files/file-format"

import { ROUTES } from "~/src/routes"

const pagePath = (section: string): RegExp => new RegExp(String.raw`^${section}(?:/[\da-z-]+)*(?:#[\w-]+)?$`, "u")

const LINKED_SECTIONS: readonly RegExp[] = [pagePath(ROUTES.DOCS.INDEX)]

const isHttpsUrl = (value: string): boolean => URL.canParse(value) && new URL(value).protocol === HTTPS_PROTOCOL

const attachmentIdInput = zod.object({
  attachmentId: idField,
})

const linkField = zod
  .string()
  .trim()
  .max(LESSON_ATTACHMENT_URL_MAX_LENGTH, { error: "urlInvalid" })
  .refine((value) => LINKED_SECTIONS.some((section) => section.test(value)) || isHttpsUrl(value), { error: "urlInvalid" })

const fileField = zod
  .file({ error: "fileRequired" })
  .min(MIN_FIELD_LENGTH, { error: "fileRequired" })
  .max(LESSON_ATTACHMENT_MAX_BYTES, { error: "fileTooLarge" })
  .transform((file, context) => {
    const format = formatOfFile({ formats: LESSON_ATTACHMENT_FORMATS, name: file.name })
    if (format) {
      return { contentType: format.contentType, file, fileName: attachmentFileName(file.name) }
    }

    context.addIssue({ code: "custom", input: file, message: "fileTypeUnsupported" })

    return zod.NEVER
  })

const titleForm = zod.object({ title: localizedTextSchema })

const fileForm = titleForm.extend({ file: fileField })

const linkForm = titleForm.extend({ url: linkField })

const createLessonAttachment = linkForm.extend({ lessonId: idField })

const reorderLessonAttachments = zod.object({
  attachmentIds: zod.array(idField),
  lessonId: idField,
})

const storedTarget = zod.discriminatedUnion("kind", [
  zod.object({
    contentType: zod.string(),
    kind: zod.literal(LESSON_ATTACHMENT_KIND.FILE),
    objectKey: zod.string(),
    sizeBytes: zod.int(),
  }),
  zod.object({
    kind: zod.literal(LESSON_ATTACHMENT_KIND.LINK),
    url: zod.string(),
  }),
])

const updateLessonAttachment = titleForm.extend(attachmentIdInput.shape).extend({ url: linkField.exactOptional() })

const uploadLessonAttachment = zod
  .instanceof(FormData)
  .transform((form) => uploadEntries({ form, locales: I18N.SUPPORTED_LOCALES }))
  .pipe(fileForm.extend({ lessonId: idField }))

export const lessonAttachmentZodSchemas = {
  createLessonAttachment,
  deleteLessonAttachment: attachmentIdInput,
  fileForm,
  linkForm,
  reorderLessonAttachments,
  storedTarget,
  titleForm,
  updateLessonAttachment,
  uploadLessonAttachment,
}
