import type { ComponentProps, JSX } from "react"

import type { useFormConfirmation } from "~/src/hooks/use-form-confirmation"

import { cn } from "~/src/lib/cn"

type FormConfirmationProps = Omit<ComponentProps<"output">, "children" | "ref"> & {
  readonly confirmation: ReturnType<typeof useFormConfirmation>
}

export const FormConfirmation = ({
  className,
  confirmation: { message, ref },
  ...props
}: FormConfirmationProps): JSX.Element | undefined => {
  if (message === "") {
    return
  }

  return (
    <output className={cn("block text-sm text-foreground outline-none", className)} {...props} ref={ref} tabIndex={-1}>
      {message}
    </output>
  )
}
