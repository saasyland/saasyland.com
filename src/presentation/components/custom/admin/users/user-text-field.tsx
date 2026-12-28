import { type ComponentProps, type JSX, useId } from "react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface UserTextFieldProps extends Omit<
  ComponentProps<typeof Input>,
  "aria-describedby" | "aria-invalid" | "id" | "name" | "onBlur" | "onChange" | "value"
> {
  readonly field: Form["stringField"]
  readonly label: string
}

export const UserTextField = ({ field, label, type = "text", ...props }: UserTextFieldProps): JSX.Element => {
  const id = useId()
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
          namespace={NAMESPACES.AUTH.VALIDATIONS}
          values={AUTH.LIMITS}
        />
      )}
    </Field>
  )
}
