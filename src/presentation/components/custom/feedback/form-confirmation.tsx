import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const FormConfirmation = ({ className, ...props }: ComponentProps<"output">): JSX.Element => (
  <output className={cn("block text-sm text-foreground outline-none empty:hidden", className)} tabIndex={-1} {...props} />
)
