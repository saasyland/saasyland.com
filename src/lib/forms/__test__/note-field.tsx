import { type ComponentProps, type JSX, useState } from "react"

import { Textarea } from "~/src/presentation/components/shadcn/textarea"

interface NoteFieldProps extends Omit<ComponentProps<typeof Textarea>, "onChange" | "value"> {
  readonly onValueChange: (value: string) => void
}

export const NoteField = ({ onValueChange, ...props }: NoteFieldProps): JSX.Element => {
  const [value, setValue] = useState("")

  return (
    <Textarea
      aria-label="Note"
      {...props}
      onChange={(event) => {
        setValue(event.target.value)
        onValueChange(event.target.value)
      }}
      value={value}
    />
  )
}
