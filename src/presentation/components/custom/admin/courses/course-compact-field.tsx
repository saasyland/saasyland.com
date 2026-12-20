import type { ComponentProps, JSX } from "react"

import { type StringField, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"

interface CourseCompactFieldProps extends Readonly<ComponentProps<typeof Input>> {
  readonly field: StringField
  readonly id: string
  readonly label: string
}

export const CourseCompactField = ({ field, id, label, ...props }: CourseCompactFieldProps): JSX.Element => (
  <Field className="min-w-0 flex-1" data-invalid={isFieldInvalid(field)}>
    <FieldLabel className="sr-only" htmlFor={id}>
      {label}
    </FieldLabel>
    <Input
      aria-describedby={`${id}-error`}
      aria-invalid={isFieldInvalid(field)}
      id={id}
      name={field.name}
      onBlur={field.handleBlur}
      onChange={(event) => {
        field.handleChange(event.target.value)
      }}
      value={field.state.value ?? ""}
      {...props}
    />
    <CourseFieldError field={field} fieldId={id} />
  </Field>
)
