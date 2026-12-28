import type { JSX } from "react"

import { ImageUp } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSE } from "~/src/modules/course/course.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { ChooseFileButton } from "~/src/presentation/components/custom/admin/choose-file-button"
import { ChosenFileName } from "~/src/presentation/components/custom/admin/chosen-file-name"
import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"

const SOURCE_EXTENSIONS = Object.keys(COURSE.COVER.SOURCE_TYPES)
const SOURCE_NAMES = SOURCE_EXTENSIONS.map((extension) => extension.toUpperCase())
const ACCEPTED_TYPES = [...SOURCE_EXTENSIONS.map((extension) => `.${extension}`), ...Object.values(COURSE.COVER.SOURCE_TYPES)]
const FIELD_ID = "course-cover-file"

export const CourseCoverField = ({ field }: { readonly field: Form["fileField"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.cover")
  const format = useFormat()

  return (
    <Field data-invalid={isFieldInvalid(field)}>
      <FieldLabel>{t("file")}</FieldLabel>
      <div className="flex flex-wrap items-center gap-3">
        <ChooseFileButton
          acceptedFileTypes={ACCEPTED_TYPES}
          field={field}
          fieldId={FIELD_ID}
          icon={<ImageUp aria-hidden className="size-4" />}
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
          height: COURSE.COVER.SIZE.height,
          max: COURSE.LIMITS.coverMaxMegabytes,
          types: format.list(SOURCE_NAMES, I18N.FORMATS.list.disjunction),
          width: COURSE.COVER.SIZE.width,
        })}
      </FieldDescription>
      <CourseFieldError field={field} fieldId={FIELD_ID} />
    </Field>
  )
}
