import type { JSX } from "react"

import { Upload } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { ChooseFileButton } from "~/src/presentation/components/custom/admin/choose-file-button"
import { ChosenFileName } from "~/src/presentation/components/custom/admin/chosen-file-name"
import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"

const ACCEPTED_TYPES = [
  ...LESSON_ATTACHMENT.EXTENSIONS.map((extension) => `.${extension}`),
  ...new Set(Object.values(LESSON_ATTACHMENT.FILE_TYPES)),
]

const FIELD_ID = "file-attachment-file"

export const FileAttachmentField = ({ field }: { readonly field: Form["fileField"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const format = useFormat()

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
        {t("fileHint", { max: LESSON_ATTACHMENT.MAX_MEGABYTES, types: format.list(LESSON_ATTACHMENT.EXTENSIONS) })}
      </FieldDescription>
      <CourseFieldError field={field} fieldId={FIELD_ID} />
    </Field>
  )
}
