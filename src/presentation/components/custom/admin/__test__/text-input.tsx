import type { ComponentProps, JSX } from "react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

interface TextInputProps extends Readonly<ComponentProps<typeof Input>> {
  readonly field: Form["stringField"]
  readonly label: string
}

export const TextInput = ({ field, id, label, ...props }: TextInputProps): JSX.Element => (
  <Field>
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <Input
      aria-invalid={isFieldInvalid(field)}
      id={id}
      onBlur={field.handleBlur}
      onChange={(event) => {
        field.handleChange(event.target.value)
      }}
      value={field.state.value ?? ""}
      {...props}
    />
  </Field>
)
