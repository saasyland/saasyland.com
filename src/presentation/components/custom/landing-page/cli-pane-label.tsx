import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const CliPaneLabel = ({ className, ...props }: Readonly<ComponentProps<"span">>): JSX.Element => (
  <span className={cn("text-label text-muted-foreground uppercase", className)} {...props} />
)
