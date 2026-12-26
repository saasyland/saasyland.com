import type { ComponentProps, JSX } from "react"

import { AUTH_VALIDATION_PARAMS } from "~/src/integrations/better-auth/auth.constants"
import { type StringField, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface UserTextFieldProps extends Omit<
  ComponentProps<typeof Input>,
  "aria-describedby" | "aria-invalid" | "id" | "name" | "onBlur" | "onChange" | "value"
> {
  readonly field: StringField
  readonly id: string
  readonly label: string
}

export const UserTextField = ({ field, id, label, type = "text", ...props }: UserTextFieldProps): JSX.Element => {
  const isInvalid = isFieldInvalid(field)

  return (
    <Field data-invalid={isInvalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        aria-describedby={`${id}-error`}
        aria-invalid={isInvalid}
        id={id}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={(event) => {
          field.handleChange(event.target.value)
        }}
        type={type}
        value={field.state.value}
        {...props}
      />
      {isInvalid && (
        <ValidationFieldError
          id={`${id}-error`}
          message={fieldErrorMessage(field.state.meta.errors)}
          namespace="auth.validations"
          params={AUTH_VALIDATION_PARAMS}
        />
      )}
    </Field>
  )
}
