import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"
import {
  COMBINING_MARKS,
  HYPHENS_BEFORE_DOT,
  LEADING_SEPARATORS,
  LESSON_ATTACHMENT_FILE_NAME_MAX_LENGTH,
  LESSON_ATTACHMENT_FORMATS,
  LESSON_ATTACHMENT_KEY_PREFIX,
  UNSAFE_CHARACTERS,
  UPLOAD_FIELDS,
} from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import type { lesson } from "~/src/modules/lesson/lesson.schema"

import { fileExtension, formatOfFile } from "~/src/lib/files/file-format"

export const attachmentContentType = (fileName: string): string | undefined =>
  formatOfFile({ formats: LESSON_ATTACHMENT_FORMATS, name: fileName })?.contentType

export const attachmentFileName = (name: string): string => {
  const safe = name
    .normalize("NFKD")
    .replaceAll(COMBINING_MARKS, "")
    .replaceAll(UNSAFE_CHARACTERS, "-")
    .replaceAll(HYPHENS_BEFORE_DOT, "")
    .replace(LEADING_SEPARATORS, "")

  if (safe.length <= LESSON_ATTACHMENT_FILE_NAME_MAX_LENGTH) {
    return safe
  }

  const extension = `.${fileExtension(safe)}`

  return `${safe.slice(0, LESSON_ATTACHMENT_FILE_NAME_MAX_LENGTH - extension.length)}${extension}`
}

export const attachmentObjectKey = ({
  attachmentId,
  fileName,
}: {
  readonly attachmentId: LessonAttachment["select"]["id"]
  readonly fileName: string
}): string => `${LESSON_ATTACHMENT_KEY_PREFIX}/${attachmentId}/${fileName}`

export const attachmentFileNameOf = (objectKey: string): string => objectKey.slice(objectKey.lastIndexOf("/") + 1)

export const uploadFormData = ({
  file,
  lessonId,
  title,
}: {
  readonly file: File
  readonly lessonId: (typeof lesson.$inferSelect)["id"]
  readonly title: LocalizedText
}): FormData => {
  const form = new FormData()
  form.set(UPLOAD_FIELDS.FILE, file)
  form.set(UPLOAD_FIELDS.LESSON_ID, lessonId)
  for (const [locale, text] of Object.entries(title)) {
    form.set(`${UPLOAD_FIELDS.TITLE}.${locale}`, text)
  }

  return form
}

export const uploadEntries = ({ form, locales }: { readonly form: FormData; readonly locales: readonly SupportedLocale[] }) => ({
  file: form.get(UPLOAD_FIELDS.FILE),
  lessonId: form.get(UPLOAD_FIELDS.LESSON_ID),
  title: Object.fromEntries(locales.flatMap((locale) => form.getAll(`${UPLOAD_FIELDS.TITLE}.${locale}`).map((text) => [locale, text]))),
})
