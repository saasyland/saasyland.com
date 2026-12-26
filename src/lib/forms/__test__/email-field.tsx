import { type ComponentProps, type JSX, useState } from "react"

import { Input } from "~/src/presentation/components/shadcn/input"

interface EmailFieldProps extends Omit<ComponentProps<typeof Input>, "onChange" | "value"> {
  readonly onValueChange: (value: string) => void
}

export const EmailField = ({ onValueChange, ...props }: EmailFieldProps): JSX.Element => {
  const [value, setValue] = useState("")

  return (
    <Input
      aria-label="Email"
      {...props}
      onChange={(event) => {
        setValue(event.target.value)
        onValueChange(event.target.value)
      }}
      value={value}
    />
  )
}
