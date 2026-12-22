import type { JSX } from "react"

import { ImageUp } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { type FileField, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE_COVER_MAX_MEGABYTES, COURSE_COVER_SIZE, COURSE_COVER_SOURCE_TYPES } from "~/src/modules/course/course.cover"

import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { ChooseFileButton } from "~/src/presentation/components/custom/admin/choose-file-button"
import { ChosenFileName } from "~/src/presentation/components/custom/admin/chosen-file-name"
import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"

const SOURCE_EXTENSIONS = Object.keys(COURSE_COVER_SOURCE_TYPES)
const SOURCE_NAMES = SOURCE_EXTENSIONS.map((extension) => extension.toUpperCase())
const ACCEPTED_TYPES = [...SOURCE_EXTENSIONS.map((extension) => `.${extension}`), ...Object.values(COURSE_COVER_SOURCE_TYPES)]
const FILE_ID = "course-cover-file"

export const CourseCoverFileField = ({ field }: { readonly field: FileField }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.cover")
  const format = useFormatter()

  return (
    <Field data-invalid={isFieldInvalid(field)}>
      <FieldLabel>{t("file")}</FieldLabel>
      <div className="flex flex-wrap items-center gap-3">
        <ChooseFileButton
          acceptedFileTypes={ACCEPTED_TYPES}
          field={field}
          fieldId={FILE_ID}
          icon={<ImageUp />}
          label={t("choose")}
          onChoose={(file) => {
            field.handleChange(file)
            field.handleBlur()
          }}
        />
        {field.state.value && <ChosenFileName file={field.state.value} />}
      </div>
      <FieldDescription>
        {t("hint", {
          height: COURSE_COVER_SIZE.height,
          max: COURSE_COVER_MAX_MEGABYTES,
          types: format.list(SOURCE_NAMES, { type: "disjunction" }),
          width: COURSE_COVER_SIZE.width,
        })}
      </FieldDescription>
      <CourseFieldError field={field} fieldId={FILE_ID} />
    </Field>
  )
}
