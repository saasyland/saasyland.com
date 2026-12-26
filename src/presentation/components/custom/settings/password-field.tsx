import type { ComponentProps, JSX } from "react"

import { AUTH_VALIDATION_PARAMS } from "~/src/integrations/better-auth/auth.constants"
import { type StringField, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { PasswordInput } from "~/src/presentation/components/custom/auth/password-input"
import { PasswordRequirements } from "~/src/presentation/components/custom/auth/password-requirements"
import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

const REQUIREMENTS_ID = "settings-password-requirements"

interface PasswordFieldProps extends ComponentProps<typeof PasswordInput> {
  readonly autoComplete: "current-password" | "new-password"
  readonly field: StringField & { readonly state: { readonly value: string } }
  readonly label: string
}

export const PasswordField = ({ autoComplete, field, id, label, ...props }: PasswordFieldProps): JSX.Element => {
  const inputId = id ?? field.name
  const isInvalid = isFieldInvalid(field)
  const isNew = autoComplete === "new-password"

  return (
    <Field data-invalid={isInvalid}>
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <PasswordInput
        aria-describedby={isNew ? `${inputId}-error ${REQUIREMENTS_ID}` : `${inputId}-error`}
        aria-invalid={isInvalid}
        autoComplete={autoComplete}
        id={inputId}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={(event) => {
          field.handleChange(event.target.value)
        }}
        value={field.state.value}
        {...props}
      />
      {isInvalid && (
        <ValidationFieldError
          id={`${inputId}-error`}
          message={fieldErrorMessage(field.state.meta.errors)}
          namespace="auth.validations"
          params={AUTH_VALIDATION_PARAMS}
        />
      )}
      {isNew && <PasswordRequirements id={REQUIREMENTS_ID} password={field.state.value} />}
    </Field>
  )
}
