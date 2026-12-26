import type { JSX } from "react"

import { Upload } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { type FileField, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import {
  LESSON_ATTACHMENT_EXTENSIONS,
  LESSON_ATTACHMENT_FILE_TYPES,
  LESSON_ATTACHMENT_MAX_MEGABYTES,
} from "~/src/modules/lesson-attachment/lesson-attachment.constants"

import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { ChooseFileButton } from "~/src/presentation/components/custom/admin/choose-file-button"
import { ChosenFileName } from "~/src/presentation/components/custom/admin/chosen-file-name"
import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"

const ACCEPTED_TYPES = [
  ...LESSON_ATTACHMENT_EXTENSIONS.map((extension) => `.${extension}`),
  ...new Set(Object.values(LESSON_ATTACHMENT_FILE_TYPES)),
]

const FIELD_ID = "file-attachment-file"

export const FileAttachmentField = ({ field }: { readonly field: FileField }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const format = useFormatter()

  return (
    <Field data-invalid={isFieldInvalid(field)}>
      <FieldLabel>{t("file")}</FieldLabel>
      <div className="flex flex-wrap items-center gap-3">
        <ChooseFileButton
          acceptedFileTypes={ACCEPTED_TYPES}
          field={field}
          fieldId={FIELD_ID}
          icon={<Upload aria-hidden className="size-4" />}
          label={t("chooseFile")}
          onChoose={(file) => {
            field.handleChange(file)
            field.handleBlur()
          }}
        />
        {field.state.value && <ChosenFileName file={field.state.value} />}
      </div>
      <FieldDescription>
        {t("fileHint", { max: LESSON_ATTACHMENT_MAX_MEGABYTES, types: format.list(LESSON_ATTACHMENT_EXTENSIONS) })}
      </FieldDescription>
      <CourseFieldError field={field} fieldId={FIELD_ID} />
    </Field>
  )
}
