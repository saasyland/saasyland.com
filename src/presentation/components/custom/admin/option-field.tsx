import { type ComponentProps, type JSX, type ReactNode, useId } from "react"

import { selectedOption } from "~/src/lib/forms/select-option"

import { Field, FieldDescription } from "~/src/presentation/components/shadcn/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/src/presentation/components/shadcn/select"

interface OptionFieldProps<TOption extends string> extends Omit<ComponentProps<typeof Select>, "children" | "onChange" | "value"> {
  readonly children: (option: TOption) => ReactNode
  readonly hint?: string
  readonly label: string
  readonly onChange: (option: TOption) => void
  readonly options: readonly TOption[]
  readonly value: TOption
}

export const OptionField = <TOption extends string>({
  children,
  hint,
  label,
  onChange,
  options,
  value,
  ...props
}: OptionFieldProps<TOption>): JSX.Element => {
  const hintId = useId()

  return (
    <Field>
      <Select
        className="w-full"
        fieldLabel={label}
        onChange={(key) => {
          onChange(selectedOption({ fallback: value, key, options }))
        }}
        value={value}
        {...(Boolean(hint) && { "aria-describedby": hintId })}
        {...props}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem id={option} key={option}>
              {children(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {Boolean(hint) && <FieldDescription id={hintId}>{hint}</FieldDescription>}
    </Field>
  )
}
