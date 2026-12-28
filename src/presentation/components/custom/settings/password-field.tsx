import type { JSX } from "react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { PasswordInput } from "~/src/presentation/components/custom/auth/password-input"
import { PasswordRequirements } from "~/src/presentation/components/custom/auth/password-requirements"
import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

const REQUIREMENTS_ID = "settings-password-requirements"

interface PasswordFieldProps {
  readonly field: Form["choiceField"] & Form["stringField"]
  readonly isNew?: boolean
  readonly label: string
}

export const PasswordField = ({ field, isNew = false, label }: PasswordFieldProps): JSX.Element => {
  const isInvalid = isFieldInvalid(field)

  return (
    <Field data-invalid={isInvalid}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <PasswordInput
        aria-describedby={isNew ? `${field.name}-error ${REQUIREMENTS_ID}` : `${field.name}-error`}
        aria-invalid={isInvalid}
        autoComplete={isNew ? "new-password" : "current-password"}
        id={field.name}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={(event) => {
          field.handleChange(event.target.value)
        }}
        value={field.state.value}
      />
      {isInvalid && (
        <ValidationFieldError
          id={`${field.name}-error`}
          message={fieldErrorMessage(field.state.meta.errors)}
          namespace={NAMESPACES.AUTH.VALIDATIONS}
          values={AUTH.LIMITS}
        />
      )}
      {isNew && <PasswordRequirements id={REQUIREMENTS_ID} password={field.state.value} />}
    </Field>
  )
}
