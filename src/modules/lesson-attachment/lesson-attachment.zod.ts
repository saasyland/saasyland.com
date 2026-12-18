import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { MIN_FIELD_LENGTH } from "~/src/modules/_core/constants/zod-fields"
import { localizedTextSchema } from "~/src/modules/_core/utils/localized-text"
import { idField, positionField } from "~/src/modules/_core/utils/zod-fields"
import { LESSON_ATTACHMENT_MAX_BYTES, LESSON_ATTACHMENT_URL_MAX_LENGTH } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { attachmentContentType, attachmentFileName, uploadEntries } from "~/src/modules/lesson-attachment/lesson-attachment.files"

import { ROUTES } from "~/src/routes"

const HTTPS_PROTOCOL = "https:"
const pagePath = (section: string): RegExp => new RegExp(`^${section}(?:/[\\da-z-]+)*(?:#[\\w-]+)?$`, "u")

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
    const contentType = attachmentContentType(file.name)
    if (contentType === undefined) {
      context.addIssue({ code: "custom", input: file, message: "fileTypeUnsupported" })

      return zod.NEVER
    }

    return { contentType, file, fileName: attachmentFileName(file.name) }
  })

const createLessonAttachment = zod.object({
  lessonId: idField,
  title: localizedTextSchema,
  url: linkField,
})

const deleteLessonAttachment = attachmentIdInput

const moveLessonAttachment = attachmentIdInput.extend({ position: positionField })

const updateLessonAttachment = attachmentIdInput.extend({ title: localizedTextSchema, url: linkField.optional() })

const uploadLessonAttachment = zod
  .instanceof(FormData)
  .transform((form) => uploadEntries({ form, locales: I18N.SUPPORTED_LOCALES }))
  .pipe(
    zod.object({
      file: fileField,
      lessonId: idField,
      title: localizedTextSchema,
    }),
  )

export const lessonAttachmentZodSchemas = {
  createLessonAttachment,
  deleteLessonAttachment,
  moveLessonAttachment,
  updateLessonAttachment,
  uploadLessonAttachment,
}
