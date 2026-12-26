import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const HighlightContent = ({ className, ...props }: ComponentProps<"div">): JSX.Element => (
  <div className={cn("relative z-20", className)} {...props} />
)
