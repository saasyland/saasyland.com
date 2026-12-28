import { type ComponentProps, type JSX, useId } from "react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"

interface CourseCompactFieldProps extends Readonly<ComponentProps<typeof Input>> {
  readonly field: Form["stringField"]
  readonly label: string
}

export const CourseCompactField = ({ field, label, ...props }: CourseCompactFieldProps): JSX.Element => {
  const id = useId()

  return (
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
}
