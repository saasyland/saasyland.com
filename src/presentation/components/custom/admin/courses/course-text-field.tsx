import type { ComponentProps, JSX } from "react"

import { type StringField, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"

import { localizedFieldDescribedBy } from "~/src/lib/localized-field"

import { Field } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseFieldSource } from "~/src/presentation/components/custom/admin/courses/course-field-source"
import { LocalizedFieldHeading } from "~/src/presentation/components/custom/admin/localized-field-heading"

interface CourseTextFieldProps extends Readonly<ComponentProps<typeof Input>> {
  readonly field: StringField
  readonly id: string
  readonly label: string
  readonly source?: LocalizedText
}

export const CourseTextField = ({ field, id, label, lang, source, ...props }: CourseTextFieldProps): JSX.Element => (
  <Field data-invalid={isFieldInvalid(field)}>
    <LocalizedFieldHeading fieldId={id} lang={lang}>
      {label}
    </LocalizedFieldHeading>
    <Input
      aria-describedby={localizedFieldDescribedBy(id)}
      aria-invalid={isFieldInvalid(field)}
      id={id}
      lang={lang}
      name={field.name}
      onBlur={field.handleBlur}
      onChange={(event) => {
        field.handleChange(event.target.value)
      }}
      value={field.state.value ?? ""}
      {...props}
    />
    {source && <CourseFieldSource fieldId={id} lang={lang} source={source} />}
    <CourseFieldError field={field} fieldId={id} />
  </Field>
)
