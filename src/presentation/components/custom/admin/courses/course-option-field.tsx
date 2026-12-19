import type { JSX, ReactNode } from "react"

import { selectedOption } from "~/src/lib/select-option"

import { Field } from "~/src/presentation/components/shadcn/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/src/presentation/components/shadcn/select"

interface CourseOptionFieldProps<TOption extends string> {
  readonly children: (option: TOption) => ReactNode
  readonly label: string
  readonly onChange: (option: TOption) => void
  readonly options: readonly TOption[]
  readonly value: TOption
}

export const CourseOptionField = <TOption extends string>({
  children,
  label,
  onChange,
  options,
  value,
}: CourseOptionFieldProps<TOption>): JSX.Element => (
  <Field>
    <Select
      className="w-full"
      fieldLabel={label}
      onChange={(key) => {
        const option = selectedOption({ key, options })
        if (option !== undefined) {
          onChange(option)
        }
      }}
      value={value}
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
  </Field>
)
