import type { ComponentProps, JSX } from "react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

import type { LocalizedText } from "~/src/modules/_core/types/localized-text"

import { localizedFieldDescribedBy } from "~/src/lib/forms/localized-field"

import { Field, FieldDescription } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { LocalizedFieldHeading } from "~/src/presentation/components/custom/admin/localized-field-heading"
import { LocalizedFieldSource } from "~/src/presentation/components/custom/admin/localized-field-source"

interface LocalizedTextFieldProps extends Readonly<ComponentProps<typeof Input>> {
  readonly field: Form["stringField"]
  readonly hint?: string
  readonly id: string
  readonly label: string
  readonly source?: LocalizedText["localizedText"]
}

export const LocalizedTextField = ({ children, field, hint, id, label, lang, source, ...props }: LocalizedTextFieldProps): JSX.Element => (
  <Field data-invalid={isFieldInvalid(field)}>
    <LocalizedFieldHeading fieldId={id} lang={lang}>
      {label}
    </LocalizedFieldHeading>
    <Input
      aria-describedby={localizedFieldDescribedBy(id)}
      aria-invalid={isFieldInvalid(field)}
      id={id}
      lang={lang}
      name={field.name}
      onBlur={field.handleBlur}
      onChange={(event) => {
        field.handleChange(event.target.value)
      }}
      value={field.state.value ?? ""}
      {...props}
    />
    {Boolean(hint) && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
    {source && <LocalizedFieldSource fieldId={id} lang={lang} source={source} />}
    {children}
  </Field>
)
