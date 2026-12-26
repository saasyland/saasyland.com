import { type ComponentProps, type JSX, useId } from "react"

import { type StringField, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { WITHDRAWAL_VALIDATION_PARAMS } from "~/src/modules/withdrawal/withdrawal.constants"

import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface WithdrawalTextFieldProps extends ComponentProps<typeof Input> {
  readonly description?: string
  readonly field: StringField
  readonly label: string
}

export const WithdrawalTextField = ({ description = "", field, label, ...props }: WithdrawalTextFieldProps): JSX.Element => {
  const id = useId()
  const isInvalid = isFieldInvalid(field)

  return (
    <Field data-invalid={isInvalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        {...props}
        aria-describedby={`${id}-description ${id}-error`}
        aria-invalid={isInvalid}
        id={id}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={(event) => {
          field.handleChange(event.target.value)
        }}
        value={field.state.value}
      />
      {description !== "" && <FieldDescription id={`${id}-description`}>{description}</FieldDescription>}
      {isInvalid && (
        <ValidationFieldError
          id={`${id}-error`}
          message={fieldErrorMessage(field.state.meta.errors)}
          namespace="withdrawal.validations"
          params={WITHDRAWAL_VALIDATION_PARAMS}
        />
      )}
    </Field>
  )
}
