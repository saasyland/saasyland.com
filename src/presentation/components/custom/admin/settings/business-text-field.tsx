import { type ComponentProps, type JSX, useId } from "react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { Field, FieldContent, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { BusinessFieldError } from "~/src/presentation/components/custom/admin/settings/business-field-error"

import { SETTINGS_CONTROL_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/styles/classes/settings"

interface BusinessTextFieldProps extends Readonly<ComponentProps<typeof Input>> {
  readonly field: Form["stringField"]
  readonly label: string
}

export const BusinessTextField = ({ field, label, ...props }: BusinessTextFieldProps): JSX.Element => {
  const id = useId()

  return (
    <Field className={SETTINGS_ROW_CLASS} data-invalid={isFieldInvalid(field)} orientation="responsive">
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
      </FieldContent>
      <div className={SETTINGS_CONTROL_CLASS}>
        <Input
          aria-describedby={`${id}-error`}
          aria-invalid={isFieldInvalid(field)}
          id={id}
          name={field.name}
          onBlur={field.handleBlur}
          onChange={(event) => {
            field.handleChange(event.target.value)
          }}
          value={field.state.value}
          {...props}
        />
        <BusinessFieldError field={field} fieldId={id} />
      </div>
    </Field>
  )
}
