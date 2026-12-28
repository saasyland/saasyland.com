import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { LocalizedText } from "~/src/modules/_core/types/localized-text"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import type { lesson } from "~/src/modules/lesson/lesson.schema"

import { fileExtension, formatOfFile } from "~/src/lib/files/file-format"

export const attachmentContentType = (fileName: string): string | undefined =>
  formatOfFile({ formats: LESSON_ATTACHMENT.FORMATS, name: fileName })?.contentType

export const attachmentFileName = (name: string): string => {
  const safe = name
    .normalize("NFKD")
    .replaceAll(LESSON_ATTACHMENT.COMBINING_MARKS, "")
    .replaceAll(LESSON_ATTACHMENT.UNSAFE_CHARACTERS, "-")
    .replaceAll(LESSON_ATTACHMENT.HYPHENS_BEFORE_DOT, "")
    .replace(LESSON_ATTACHMENT.LEADING_SEPARATORS, "")

  if (safe.length <= LESSON_ATTACHMENT.FILE_NAME_MAX_LENGTH) {
    return safe
  }

  const extension = `.${fileExtension(safe)}`

  return `${safe.slice(0, LESSON_ATTACHMENT.FILE_NAME_MAX_LENGTH - extension.length)}${extension}`
}

export const attachmentObjectKey = ({
  attachmentId,
  fileName,
}: {
  readonly attachmentId: LessonAttachment["select"]["id"]
  readonly fileName: string
}): string => `${LESSON_ATTACHMENT.KEY_PREFIX}/${attachmentId}/${fileName}`

export const attachmentFileNameOf = (objectKey: string): string => objectKey.slice(objectKey.lastIndexOf("/") + 1)

export const uploadFormData = ({
  file,
  lessonId,
  title,
}: {
  readonly file: File
  readonly lessonId: (typeof lesson.$inferSelect)["id"]
  readonly title: LocalizedText["localizedText"]
}): FormData => {
  const form = new FormData()
  form.set(LESSON_ATTACHMENT.UPLOAD_FIELDS.FILE, file)
  form.set(LESSON_ATTACHMENT.UPLOAD_FIELDS.LESSON_ID, lessonId)
  for (const [locale, text] of Object.entries(title)) {
    form.set(`${LESSON_ATTACHMENT.UPLOAD_FIELDS.TITLE}.${locale}`, text)
  }

  return form
}

export const uploadEntries = ({ form, locales }: { readonly form: FormData; readonly locales: readonly I18n["locale"][] }) => ({
  file: form.get(LESSON_ATTACHMENT.UPLOAD_FIELDS.FILE),
  lessonId: form.get(LESSON_ATTACHMENT.UPLOAD_FIELDS.LESSON_ID),
  title: Object.fromEntries(
    locales.flatMap((locale) => form.getAll(`${LESSON_ATTACHMENT.UPLOAD_FIELDS.TITLE}.${locale}`).map((text) => [locale, text])),
  ),
})
