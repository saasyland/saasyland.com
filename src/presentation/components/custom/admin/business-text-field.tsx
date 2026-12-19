import type { ComponentProps, JSX } from "react"

import { type StringField, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { Field, FieldContent, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { BusinessFieldError } from "~/src/presentation/components/custom/admin/business-field-error"
import { SETTINGS_CONTROL_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-section"

interface BusinessTextFieldProps extends Readonly<ComponentProps<typeof Input>> {
  readonly field: StringField
  readonly id: string
  readonly label: string
}

export const BusinessTextField = ({ field, id, label, ...props }: BusinessTextFieldProps): JSX.Element => (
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
