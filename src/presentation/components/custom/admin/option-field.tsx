import { type ComponentProps, type JSX, useId } from "react"

import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { selectedOption } from "~/src/lib/forms/select-option"

import { Field, FieldDescription } from "~/src/presentation/components/shadcn/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/src/presentation/components/shadcn/select"

interface OptionFieldProps<TOption extends string> extends Pick<ComponentProps<typeof Select>, "isDisabled"> {
  readonly field: Form<TOption>["choiceField"]
  readonly hint?: string
  readonly label: string
  readonly options: readonly (Pick<ComponentProps<typeof SelectItem>, "lang"> & { readonly id: TOption; readonly label: string })[]
}

export const OptionField = <TOption extends string>({ field, hint, label, options, ...props }: OptionFieldProps<TOption>): JSX.Element => {
  const hintId = useId()

  return (
    <Field>
      <Select
        className="w-full"
        fieldLabel={label}
        onChange={(key) => {
          field.handleChange(selectedOption({ fallback: field.state.value, key, options: options.map(({ id }) => id) }))
        }}
        value={field.state.value}
        {...(Boolean(hint) && { "aria-describedby": hintId })}
        {...props}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem id={option.id} key={option.id} lang={option.lang}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {Boolean(hint) && <FieldDescription id={hintId}>{hint}</FieldDescription>}
    </Field>
  )
}
