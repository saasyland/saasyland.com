import type { JSX } from "react"

import { Upload } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { COURSE } from "~/src/modules/course/course.constants"

import type { useCourseImport } from "~/src/hooks/courses/use-course-import"

import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { ChooseFileButton } from "~/src/presentation/components/custom/admin/choose-file-button"
import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"

const ACCEPTED_TYPES = [".json", COURSE.DOCUMENT_MEDIA_TYPE]

const FIELD_ID = "import-courses-document"

interface ImportCoursesDocumentFieldProps {
  readonly field: Form["stringField"]
  readonly form: ReturnType<typeof useCourseImport>["form"]
  readonly onRead: () => void
}

export const ImportCoursesDocumentField = ({ field, form, onRead }: ImportCoursesDocumentFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.transfer.dialog")

  const readDocument = async (chosen: File): Promise<void> => {
    onRead()
    form.setFieldValue("file", chosen)
    field.handleChange(await chosen.text())
    field.handleBlur()
  }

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
          onChoose={(chosen) => {
            if (chosen) {
              void readDocument(chosen)
            }
          }}
        />
        <form.Subscribe selector={(state) => state.values.file}>
          {(file) => file && <span className="min-w-0 truncate font-mono text-spec text-muted-foreground">{file.name}</span>}
        </form.Subscribe>
      </div>
      <FieldDescription>{t("fileHint")}</FieldDescription>
      <CourseFieldError field={field} fieldId={FIELD_ID} />
    </Field>
  )
}
